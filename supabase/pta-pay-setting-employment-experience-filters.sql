-- Preserve legacy Home Health reports as per-visit; other legacy reports are hourly.
alter table public.pta_pay_insights add column if not exists rate_unit text;
alter table public.pta_pay_insights add constraint pta_pay_rate_unit_check check (
  rate_unit is null or
  (setting = 'Home Health' and (rate_unit = 'visit' or (employment_type = 'Full-time' and rate_unit = 'hour'))) or
  (setting <> 'Home Health' and rate_unit = 'hour')
);
grant select(rate_unit), insert(rate_unit), update(rate_unit) on public.pta_pay_insights to authenticated;

create or replace function pta_pay_private.filtered_state_averages(p_setting text, p_employment text, p_experience text)
returns table(state text, average_rate numeric, report_count bigint)
language sql stable security definer set search_path = '' as $$
  select r.state, round(avg(r.rate),2), count(r.rate)
  from public.pta_pay_insights r
  where (select auth.uid()) is not null and (select public.pta_is_member())
    and (p_setting = 'ALL' or r.setting = p_setting)
    and (
      p_employment = 'ALL'
      or (p_setting = 'Home Health' and (
        (p_employment = 'Full-time' and r.employment_type = 'Full-time' and r.rate_unit = 'hour')
        or (p_employment = 'Per Visit' and coalesce(r.rate_unit,'visit') = 'visit')
      ))
      or (p_setting <> 'Home Health' and (
        (p_employment = 'Full-time' and r.employment_type = 'Full-time')
        or (p_employment = 'Part-time' and r.employment_type in ('Part-time','PRN','Per Diem'))
      ))
    )
    and (
      p_experience = 'ALL'
      or (p_experience = 'New Grad' and r.experience_years = 0)
      or (p_experience = '1-3' and r.experience_years between 1 and 3)
      or (p_experience = '4-10' and r.experience_years between 4 and 10)
      or (p_experience = '11+' and r.experience_years >= 11)
    )
  group by r.state order by r.state;
$$;
revoke all on function pta_pay_private.filtered_state_averages(text,text,text) from public, anon;
grant execute on function pta_pay_private.filtered_state_averages(text,text,text) to authenticated;
create or replace function public.pta_pay_filtered_state_averages(p_setting text, p_employment text, p_experience text)
returns table(state text, average_rate numeric, report_count bigint)
language sql stable security invoker set search_path = '' as $$
  select * from pta_pay_private.filtered_state_averages(p_setting,p_employment,p_experience);
$$;
revoke all on function public.pta_pay_filtered_state_averages(text,text,text) from public, anon;
grant execute on function public.pta_pay_filtered_state_averages(text,text,text) to authenticated;

create or replace function pta_pay_private.mark_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op='UPDATE' then
    if (old.state,old.setting,old.employment_type,old.rate,old.gas_reimbursement,old.experience_years,coalesce(old.rate_unit,case when old.setting='Home Health' then 'visit' else 'hour' end)) is not distinct from (new.state,new.setting,new.employment_type,new.rate,new.gas_reimbursement,new.experience_years,coalesce(new.rate_unit,case when new.setting='Home Health' then 'visit' else 'hour' end)) then return new; end if;
  end if;
  insert into pta_pay_private.activity(singleton,updated_at) values(true,pg_catalog.clock_timestamp()) on conflict(singleton) do update set updated_at=greatest(pta_pay_private.activity.updated_at,excluded.updated_at);
  return new;
end $$;
notify pgrst, 'reload schema';