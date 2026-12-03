create or replace function public.tyc_hidden_board_mark_unread(
  p_token text, p_month date, p_post uuid, p_guest text default null
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  reader bytea;
  calendar jsonb;
begin
  if p_post is null then
    return jsonb_build_object('error', 'missing');
  end if;

  -- Use the same board access and post checks as the read calendar.
  calendar := public.tyc_hidden_board_reading_calendar(p_token, p_month, p_post);
  if calendar ? 'error' then
    return calendar;
  end if;

  if auth.uid() is not null then
    reader := extensions.digest('member:' || auth.uid()::text, 'sha256');
  elsif p_guest ~ '^[0-9a-f]{64}$' then
    reader := extensions.digest('guest:' || p_guest, 'sha256');
  else
    return jsonb_build_object('error', 'reader_identity');
  end if;

  delete from tyc_hidden_board.read_receipts
  where post_id = p_post and reader_key = reader;

  return public.tyc_hidden_board_reading_calendar(p_token, p_month, p_post);
end;
$$;

revoke all on function public.tyc_hidden_board_mark_unread(text,date,uuid,text) from public, anon, authenticated;
grant execute on function public.tyc_hidden_board_mark_unread(text,date,uuid,text) to anon, authenticated;
