begin;
create or replace function public.pta_pay_state_averages(p_setting text)
returns table(state text, average_rate numeric, report_count bigint)
language sql stable security invoker set search_path = ''
as $$
  select r.state, round(avg(r.rate),2), count(r.rate)
  from public.pta_pay_insights as r
  where r.setting = p_setting and (select public.pta_is_member())
  group by r.state
  order by r.state;
$$;
revoke all on function public.pta_pay_state_averages(text) from public, anon, authenticated;
grant execute on function public.pta_pay_state_averages(text) to authenticated;
commit;