create table tyc_hidden_board.read_receipts (
  post_id uuid not null references tyc_hidden_board.entries(id) on delete cascade,
  reader_key bytea not null,
  reader_name text not null check (char_length(reader_name) between 1 and 60),
  read_at timestamptz not null default clock_timestamp(),
  primary key (post_id, reader_key)
);
create index on tyc_hidden_board.read_receipts (read_at);

create function public.tyc_hidden_board_reading_calendar(
  p_token text, p_month date, p_post uuid default null,
  p_name text default null, p_guest text default null
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  board_zone constant text := 'America/Los_Angeles';
  today date := (clock_timestamp() at time zone board_zone)::date;
  month_start date;
  receipts jsonb;
  reader bytea;
  recorded_date date;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' or not exists (
    select 1 from tyc_hidden_board.sessions
    where token_hash = extensions.digest(p_token, 'sha256') and expires_at > clock_timestamp()
  ) then
    return jsonb_build_object('error', 'locked');
  end if;
  month_start := date_trunc('month', coalesce(p_month, today)::timestamp)::date;
  if p_post is not null and not exists (
    select 1 from tyc_hidden_board.entries where id = p_post and parent_id is null
  ) then
    return jsonb_build_object('error', 'missing');
  end if;

  if p_name is not null then
    p_name := regexp_replace(p_name, '^[[:space:]]+|[[:space:]]+$', '', 'g');
    if p_post is null or char_length(p_name) not between 1 and 60 then
      return jsonb_build_object('error', 'invalid_name');
    end if;
    if auth.uid() is not null then
      reader := extensions.digest('member:' || auth.uid()::text, 'sha256');
    elsif p_guest ~ '^[0-9a-f]{64}$' then
      reader := extensions.digest('guest:' || p_guest, 'sha256');
    else
      return jsonb_build_object('error', 'reader_identity');
    end if;
    insert into tyc_hidden_board.read_receipts (post_id, reader_key, reader_name)
    values (p_post, reader, p_name)
    on conflict (post_id, reader_key) do nothing;
    select (read_at at time zone board_zone)::date into recorded_date
    from tyc_hidden_board.read_receipts where post_id = p_post and reader_key = reader;
    month_start := date_trunc('month', recorded_date::timestamp)::date;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'date', (r.read_at at time zone board_zone)::date,
    'name', r.reader_name,
    'title', case when p_post is null then e.title end
  ) order by r.read_at, r.post_id, r.reader_key), '[]'::jsonb)
  into receipts
  from tyc_hidden_board.read_receipts r
  join tyc_hidden_board.entries e on e.id = r.post_id
  where (p_post is null or r.post_id = p_post)
    and r.read_at >= (month_start::timestamp at time zone board_zone)
    and r.read_at < ((month_start + interval '1 month') at time zone board_zone);

  return jsonb_build_object('today', today, 'month', month_start,
    'recorded_date', recorded_date, 'receipts', receipts);
exception when foreign_key_violation then
  return jsonb_build_object('error', 'missing');
end;
$$;

revoke all on function public.tyc_hidden_board_reading_calendar(text,date,uuid,text,text) from public, anon, authenticated;
grant execute on function public.tyc_hidden_board_reading_calendar(text,date,uuid,text,text) to anon, authenticated;
