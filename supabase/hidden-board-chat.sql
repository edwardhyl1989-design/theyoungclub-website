create table tyc_hidden_board.chat_visitors (
  id bigint generated always as identity primary key,
  visitor_hash bytea unique not null,
  last_seen timestamptz not null,
  last_message timestamptz
);
create index on tyc_hidden_board.chat_visitors (last_seen);

create table tyc_hidden_board.chat_messages (
  id bigint generated always as identity primary key,
  visitor_number bigint not null,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default clock_timestamp()
);
create index on tyc_hidden_board.chat_messages (created_at);

create function public.tyc_hidden_board_chat(
  p_token text, p_visitor text, p_action text, p_body text default null
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  visitor_key bytea;
  visitor_number bigint;
  seen_at timestamptz := clock_timestamp();
  online_list jsonb;
  recent_messages jsonb;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' or not exists (
    select 1 from tyc_hidden_board.sessions
    where token_hash = extensions.digest(p_token, 'sha256') and expires_at > seen_at
  ) then
    return jsonb_build_object('error', 'locked');
  end if;
  if p_visitor is null or p_visitor !~ '^[0-9a-f]{64}$'
    or p_action is null or p_action not in ('sync', 'heartbeat', 'send', 'leave') then
    return jsonb_build_object('error', 'invalid');
  end if;

  visitor_key := extensions.digest(p_visitor, 'sha256');
  if p_action = 'leave' then
    update tyc_hidden_board.chat_visitors
    set last_seen = seen_at - interval '1 minute'
    where visitor_hash = visitor_key;
    return jsonb_build_object('ok', true);
  end if;

  if p_action = 'send' then
    p_body := regexp_replace(coalesce(p_body, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
    if char_length(p_body) not between 1 and 500 then
      return jsonb_build_object('error', 'invalid');
    end if;
  end if;

  -- Update existing visitors first so a heartbeat does not consume an identity number.
  update tyc_hidden_board.chat_visitors set last_seen = seen_at
  where visitor_hash = visitor_key returning id into visitor_number;
  if not found then
    insert into tyc_hidden_board.chat_visitors (visitor_hash, last_seen)
    values (visitor_key, seen_at)
    on conflict (visitor_hash) do update set last_seen = excluded.last_seen
    returning id into visitor_number;
    delete from tyc_hidden_board.chat_visitors
    where last_seen < seen_at - interval '10 minutes' and id <> visitor_number;
  end if;

  if p_action = 'send' then
    update tyc_hidden_board.chat_visitors set last_message = seen_at
    where id = visitor_number and
      (last_message is null or last_message <= seen_at - interval '2 seconds');
    if not found then return jsonb_build_object('error', 'rate_limit'); end if;
    insert into tyc_hidden_board.chat_messages (visitor_number, body)
    values (visitor_number, p_body);
    delete from tyc_hidden_board.chat_messages where created_at < seen_at - interval '24 hours';
  end if;

  select coalesce(jsonb_agg(id order by id), '[]'::jsonb) into online_list
  from tyc_hidden_board.chat_visitors where last_seen > seen_at - interval '55 seconds';

  if p_action <> 'heartbeat' then
    select coalesce(jsonb_agg(to_jsonb(message) order by message.id), '[]'::jsonb)
    into recent_messages from (
      select id, chat_messages.visitor_number as sender, body, created_at
      from tyc_hidden_board.chat_messages
      where created_at >= seen_at - interval '24 hours'
      order by id desc limit 50
    ) message;
  end if;
  return jsonb_build_object('visitor', visitor_number, 'online', online_list, 'messages', recent_messages);
end;
$$;

revoke all on function public.tyc_hidden_board_chat(text,text,text,text) from public, anon, authenticated;
grant execute on function public.tyc_hidden_board_chat(text,text,text,text) to anon, authenticated;
