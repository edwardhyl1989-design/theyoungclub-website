-- Admin-only moderation and exemption from the four-report cap.
alter table public.pta_pay_insights drop constraint pta_pay_slot_range;
alter table public.pta_pay_insights add constraint pta_pay_slot_range check (report_slot >= 1);

create or replace function pta_pay_private.assign_slot()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_admin boolean; v_count integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text,71423));
  select report_slot into new.report_slot from public.pta_pay_insights
   where user_id=new.user_id and state=new.state and setting=new.setting and employment_type=new.employment_type;
  if found then return new; end if;
  v_admin := coalesce(new.user_id=(select auth.uid()) and (select public.is_job_admin()),false);
  select count(*) into v_count from public.pta_pay_insights where user_id=new.user_id;
  if not v_admin and v_count>=4 then
    raise exception using errcode='PT004',message='Maximum 4 pay reports per account';
  end if;
  select s into new.report_slot from pg_catalog.generate_series(1,4) s
    where not exists(select 1 from public.pta_pay_insights r where r.user_id=new.user_id and r.report_slot=s) order by s limit 1;
  if new.report_slot is null and v_admin then
    select coalesce(max(report_slot),0)+1 into new.report_slot from public.pta_pay_insights where user_id=new.user_id;
  end if;
  if new.report_slot is null then raise exception using errcode='PT004',message='Maximum 4 pay reports per account'; end if;
  return new;
end $$;
revoke all on function pta_pay_private.assign_slot() from public,anon,authenticated;

-- Return the report, not its author. Opaque fingerprint also prevents stale deletion after an edit.
create or replace function pta_pay_private.admin_reports(p_offset integer)
returns table(report_key text,state text,setting text,employment_type text,rate numeric,rate_unit text,gas_reimbursement boolean,experience_years smallint,report_month date,total_count bigint)
language plpgsql stable security definer set search_path='' as $$
begin
  if (select auth.uid()) is null or not coalesce((select public.is_job_admin()),false) then
    raise exception 'Administrator permission required' using errcode='42501';
  end if;
  if p_offset is null or p_offset<0 then raise exception 'Invalid offset' using errcode='22023'; end if;
  return query select pg_catalog.md5(pg_catalog.to_jsonb(r)::text),r.state,r.setting,r.employment_type,r.rate,r.rate_unit,r.gas_reimbursement,r.experience_years,r.report_month,count(*) over()
    from public.pta_pay_insights r
    order by r.rate desc,r.report_month desc,r.user_id,r.state,r.setting,r.employment_type
    limit 25 offset p_offset;
end $$;
revoke all on function pta_pay_private.admin_reports(integer) from public,anon;
grant execute on function pta_pay_private.admin_reports(integer) to authenticated;
create or replace function public.pta_pay_admin_reports(p_offset integer)
returns table(report_key text,state text,setting text,employment_type text,rate numeric,rate_unit text,gas_reimbursement boolean,experience_years smallint,report_month date,total_count bigint)
language sql stable security invoker set search_path='' as $$
  select * from pta_pay_private.admin_reports(p_offset);
$$;
revoke all on function public.pta_pay_admin_reports(integer) from public,anon;
grant execute on function public.pta_pay_admin_reports(integer) to authenticated;

create or replace function pta_pay_private.admin_delete_report(p_report_key text)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_deleted integer;
begin
  if (select auth.uid()) is null or not coalesce((select public.is_job_admin()),false) then
    raise exception 'Administrator permission required' using errcode='42501';
  end if;
  if p_report_key is null or p_report_key !~ '^[0-9a-f]{32}$' then raise exception 'Invalid report key' using errcode='22023'; end if;
  delete from public.pta_pay_insights r where pg_catalog.md5(pg_catalog.to_jsonb(r)::text)=p_report_key;
  get diagnostics v_deleted=row_count;
  if v_deleted>1 then raise exception 'Ambiguous report key'; end if;
  return v_deleted=1;
end $$;
revoke all on function pta_pay_private.admin_delete_report(text) from public,anon;
grant execute on function pta_pay_private.admin_delete_report(text) to authenticated;
create or replace function public.pta_pay_admin_delete_report(p_report_key text)
returns boolean language sql security invoker set search_path='' as $$
  select pta_pay_private.admin_delete_report(p_report_key);
$$;
revoke all on function public.pta_pay_admin_delete_report(text) from public,anon;
grant execute on function public.pta_pay_admin_delete_report(text) to authenticated;
notify pgrst, 'reload schema';