begin;
create table if not exists public.pta_pay_insights (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  state text not null check (state in ('AL','AK','AZ','AR','CA','CO','CT','DE','DC','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY')),
  setting text not null check (setting in ('Outpatient','Inpatient / Acute Care','Inpatient Rehab','Home Health','Skilled Nursing Facility','School-based','Other')),
  employment_type text not null check (employment_type in ('Full-time','Part-time','PRN','Per Diem')),
  rate numeric(7,2) not null check (rate > 0 and rate <= 1000),
  gas_reimbursement boolean,
  report_month date not null default (date_trunc('month', current_timestamp at time zone 'America/Los_Angeles')::date),
  primary key (user_id,state,setting,employment_type),
  constraint pta_pay_gas_setting check ((setting = 'Home Health' and gas_reimbursement is not null) or (setting <> 'Home Health' and gas_reimbursement is null))
);
alter table public.pta_pay_insights enable row level security;
revoke all on public.pta_pay_insights from public, anon, authenticated;
grant select (state,setting,employment_type,rate,gas_reimbursement,report_month) on public.pta_pay_insights to authenticated;
grant insert (state,setting,employment_type,rate,gas_reimbursement) on public.pta_pay_insights to authenticated;
grant update (rate,gas_reimbursement) on public.pta_pay_insights to authenticated;
create policy pta_pay_member_read on public.pta_pay_insights for select to authenticated using ((select public.pta_is_member()));
create policy pta_pay_licensed_insert on public.pta_pay_insights for insert to authenticated with check (
  user_id = (select auth.uid()) and (select public.tyc_account_is_allowed()) and exists (
    select 1 from public.pta_members m where m.user_id = (select auth.uid()) and m.membership_status = 'approved' and m.member_type = 'PTA'
  )
);
create policy pta_pay_licensed_update on public.pta_pay_insights for update to authenticated using (
  user_id = (select auth.uid()) and (select public.tyc_account_is_allowed()) and exists (
    select 1 from public.pta_members m where m.user_id = (select auth.uid()) and m.membership_status = 'approved' and m.member_type = 'PTA'
  )
) with check (
  user_id = (select auth.uid()) and (select public.tyc_account_is_allowed()) and exists (
    select 1 from public.pta_members m where m.user_id = (select auth.uid()) and m.membership_status = 'approved' and m.member_type = 'PTA'
  )
);
create or replace function public.pta_pay_refresh_month() returns trigger language plpgsql set search_path = '' as $$
begin
  new.report_month := date_trunc('month', current_timestamp at time zone 'America/Los_Angeles')::date;
  return new;
end;
$$;
revoke execute on function public.pta_pay_refresh_month() from public, anon, authenticated;
create trigger pta_pay_refresh_month before update on public.pta_pay_insights for each row execute function public.pta_pay_refresh_month();
create index pta_pay_insights_filter_idx on public.pta_pay_insights(state,setting,employment_type);
commit;