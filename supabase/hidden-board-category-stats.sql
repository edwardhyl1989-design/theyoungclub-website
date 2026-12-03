create function public.tyc_hidden_board_category_stats(p_token text)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  result jsonb;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' or not exists (
    select 1 from tyc_hidden_board.sessions
    where token_hash = extensions.digest(p_token, 'sha256') and expires_at > now()
  ) then return jsonb_build_object('error', 'locked'); end if;

  select jsonb_object_agg(stat_key, jsonb_build_object('count', post_count, 'recent', recent))
  into result
  from (
    select case when grouping(category) = 1 then 'all' else category end as stat_key,
      count(*) as post_count, coalesce(max(created_at) > now() - interval '24 hours', false) as recent
    from tyc_hidden_board.entries
    where parent_id is null
    group by grouping sets ((), (category))
    having grouping(category) = 1 or category is not null
  ) counts;
  return result;
end;
$$;

revoke all on function public.tyc_hidden_board_category_stats(text) from public, anon, authenticated;
grant execute on function public.tyc_hidden_board_category_stats(text) to anon, authenticated;
