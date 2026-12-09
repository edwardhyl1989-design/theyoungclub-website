begin;
alter table public.pta_pay_insights
  add column if not exists experience_years smallint check (experience_years between 0 and 20);
drop policy if exists pta_pay_member_read on public.pta_pay_insights;
create policy pta_pay_member_read on public.pta_pay_insights for select to authenticated
  using (user_id = (select auth.uid()) and (select public.pta_is_member()));
grant select (experience_years) on public.pta_pay_insights to authenticated;
grant insert (experience_years) on public.pta_pay_insights to authenticated;
grant update (state,setting,employment_type,experience_years) on public.pta_pay_insights to authenticated;

-- Only aggregated community statistics cross the ownership boundary.
create schema if not exists pta_pay_private;
revoke all on schema pta_pay_private from public, anon, authenticated;
grant usage on schema pta_pay_private to authenticated;
create or replace function pta_pay_private.state_averages(p_setting text)
returns table(state text, average_rate numeric, report_count bigint)
language sql stable security definer set search_path = ''
as $$
  select r.state, round(avg(r.rate),2), count(r.rate)
  from public.pta_pay_insights as r
  where r.setting = p_setting
    and (select auth.uid()) is not null
    and (select public.pta_is_member())
  group by r.state
  order by r.state;
$$;
revoke all on function pta_pay_private.state_averages(text) from public, anon, authenticated;
grant execute on function pta_pay_private.state_averages(text) to authenticated;
create or replace function public.pta_pay_state_averages(p_setting text)
returns table(state text, average_rate numeric, report_count bigint)
language sql stable security invoker set search_path = ''
as $$
  select * from pta_pay_private.state_averages(p_setting);
$$;
revoke all on function public.pta_pay_state_averages(text) from public, anon, authenticated;
grant execute on function public.pta_pay_state_averages(text) to authenticated;
commit;