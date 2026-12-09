begin;
create or replace function pta_pay_private.state_averages(p_setting text)
returns table(state text, average_rate numeric, report_count bigint)
language sql stable security definer set search_path = ''
as $$
  select r.state, round(avg(r.rate),2), count(r.rate)
  from public.pta_pay_insights as r
  where (p_setting = 'ALL' or r.setting = p_setting)
    and (select auth.uid()) is not null
    and (select public.pta_is_member())
  group by r.state
  order by r.state;
$$;
commit;