create schema tyc_hidden_board;
revoke all on schema tyc_hidden_board from public, anon, authenticated;

create table tyc_hidden_board.settings (
  singleton boolean primary key default true check (singleton),
  pin_hash text not null,
  attempt_window timestamptz not null default now(),
  failures integer not null default 0
);

create table tyc_hidden_board.sessions (
  token_hash bytea primary key,
  expires_at timestamptz not null
);
create index on tyc_hidden_board.sessions (expires_at);

create table tyc_hidden_board.entries (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references tyc_hidden_board.entries(id) on delete cascade,
  author_id uuid,
  guest_hash bytea,
  author_name text not null,
  title text,
  body text not null,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  check ((author_id is null) <> (guest_hash is null)),
  check ((parent_id is null) = (title is not null)),
  check (char_length(author_name) between 1 and 40),
  check (title is null or char_length(title) between 1 and 150),
  check (char_length(body) between 1 and 10000)
);
create index on tyc_hidden_board.entries (parent_id, created_at desc, id desc);

create function public.tyc_hidden_board_unlock(p_pin text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  settings tyc_hidden_board.settings%rowtype;
  token text;
begin
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then
    return jsonb_build_object('error', 'invalid_pin');
  end if;
  select * into settings from tyc_hidden_board.settings where singleton for update;
  if not found then return jsonb_build_object('error', 'unavailable'); end if;
  if settings.attempt_window <= now() - interval '5 minutes' then
    update tyc_hidden_board.settings set failures = 0, attempt_window = now() where singleton;
    settings.failures := 0;
  end if;
  if settings.failures >= 15 then return jsonb_build_object('error', 'rate_limit'); end if;
  if extensions.crypt(p_pin, settings.pin_hash) is distinct from settings.pin_hash then
    update tyc_hidden_board.settings set failures = failures + 1 where singleton;
    return jsonb_build_object('error', 'invalid_pin');
  end if;
  token := encode(extensions.gen_random_bytes(32), 'hex');
  delete from tyc_hidden_board.sessions where expires_at <= now();
  insert into tyc_hidden_board.sessions values (extensions.digest(token, 'sha256'), now() + interval '8 hours');
  return jsonb_build_object('token', token);
end;
$$;

create function public.tyc_hidden_board_action(
  p_token text, p_guest text, p_action text, p_id uuid default null,
  p_title text default null, p_body text default null,
  p_name text default null, p_offset integer default 0
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  viewer uuid := auth.uid();
  guest bytea;
  staff boolean := false;
  entry tyc_hidden_board.entries%rowtype;
  result jsonb;
  start_at integer := greatest(coalesce(p_offset, 0), 0);
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' or not exists (
    select 1 from tyc_hidden_board.sessions
    where token_hash = extensions.digest(p_token, 'sha256') and expires_at > now()
  ) then return jsonb_build_object('error', 'locked'); end if;

  if viewer is not null then
    staff := coalesce(public.tyc_has_staff_scope('community'), false);
  elsif p_guest ~ '^[0-9a-f]{64}$' then
    guest := extensions.digest(p_guest, 'sha256');
  end if;

  if p_action = 'list' then
    select coalesce(jsonb_agg(row_data order by created_at desc, id desc), '[]'::jsonb)
    into result
    from (
      select e.id, e.created_at, jsonb_build_object(
        'id', e.id, 'title', e.title, 'author', e.author_name, 'created_at', e.created_at,
        'reply_count', (select count(*) from tyc_hidden_board.entries c where c.parent_id = e.id)
      ) as row_data
      from tyc_hidden_board.entries e where e.parent_id is null
      order by e.created_at desc, e.id desc limit 21 offset start_at
    ) page;
    return result;
  end if;

  if p_action in ('read', 'reply') then
    select * into entry from tyc_hidden_board.entries where id = p_id and parent_id is null;
    if not found then return jsonb_build_object('error', 'missing'); end if;
  end if;

  if p_action = 'read' then
    select coalesce(jsonb_agg(row_data order by created_at, id), '[]'::jsonb)
    into result
    from (
      select e.id, e.created_at, jsonb_build_object(
        'id', e.id, 'body', e.body, 'author', e.author_name, 'created_at', e.created_at,
        'edited_at', e.edited_at, 'can_manage',
        staff or coalesce(e.author_id = viewer or e.guest_hash = guest, false)
      ) as row_data
      from tyc_hidden_board.entries e where e.parent_id = entry.id
      order by e.created_at, e.id limit 21 offset start_at
    ) page;
    return jsonb_build_object(
      'post', jsonb_build_object('id', entry.id, 'title', entry.title, 'body', entry.body,
        'author', entry.author_name, 'created_at', entry.created_at, 'edited_at', entry.edited_at,
        'can_manage', staff or coalesce(entry.author_id = viewer or entry.guest_hash = guest, false)),
      'replies', result
    );
  end if;

  if p_action = 'delete' then
    delete from tyc_hidden_board.entries
    where id = p_id and (staff or author_id = viewer or guest_hash = guest);
    if not found then return jsonb_build_object('error', 'permission'); end if;
    return jsonb_build_object('ok', true);
  end if;

  if p_action is null or p_action not in ('post', 'reply', 'edit') then
    return jsonb_build_object('error', 'invalid');
  end if;

  p_body := btrim(p_body);
  p_title := btrim(p_title);
  if p_body is null or char_length(p_body) not between 1 and 10000 then
    return jsonb_build_object('error', 'invalid');
  end if;

  if p_action = 'edit' then
    update tyc_hidden_board.entries
    set body = p_body, title = case when parent_id is null then p_title end, edited_at = now()
    where id = p_id and (staff or author_id = viewer or guest_hash = guest)
      and (parent_id is not null or char_length(p_title) between 1 and 150);
    if not found then return jsonb_build_object('error', 'permission'); end if;
    return jsonb_build_object('ok', true);
  end if;

  if viewer is null and guest is null then return jsonb_build_object('error', 'identity'); end if;
  if p_action = 'post' and (p_title is null or char_length(p_title) not between 1 and 150) then
    return jsonb_build_object('error', 'invalid');
  end if;
  if viewer is not null then
    select display_name into p_name from public.pta_members where user_id = viewer;
    p_name := coalesce(nullif(btrim(p_name), ''), auth.jwt()->'user_metadata'->>'display_name', 'Member');
  else
    p_name := coalesce(nullif(btrim(p_name), ''), 'Guest');
  end if;

  insert into tyc_hidden_board.entries (parent_id, author_id, guest_hash, author_name, title, body)
  values (case when p_action = 'reply' then p_id end, viewer, guest,
          left(p_name, 40), case when p_action = 'post' then p_title end, p_body)
  returning id into p_id;
  return jsonb_build_object('id', p_id);
exception when foreign_key_violation then
  return jsonb_build_object('error', 'missing');
end;
$$;

revoke all on function public.tyc_hidden_board_unlock(text) from public, anon, authenticated;
revoke all on function public.tyc_hidden_board_action(text,text,text,uuid,text,text,text,integer) from public, anon, authenticated;
grant execute on function public.tyc_hidden_board_unlock(text) to anon, authenticated;
grant execute on function public.tyc_hidden_board_action(text,text,text,uuid,text,text,text,integer) to anon, authenticated;
