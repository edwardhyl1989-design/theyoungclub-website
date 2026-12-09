begin;
alter table public.pta_pay_insights add column report_slot smallint;
with ranked as (select user_id,state,setting,employment_type,row_number() over(partition by user_id order by state,setting,employment_type) as slot from public.pta_pay_insights)
update public.pta_pay_insights r set report_slot=s.slot from ranked s where (r.user_id,r.state,r.setting,r.employment_type)=(s.user_id,s.state,s.setting,s.employment_type);
alter table public.pta_pay_insights alter column report_slot set not null, add constraint pta_pay_slot_range check(report_slot between 1 and 4), add constraint pta_pay_slot_unique unique(user_id,report_slot);
create function pta_pay_private.assign_slot() returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text, 71423));
  select report_slot into new.report_slot from public.pta_pay_insights where user_id=new.user_id and state=new.state and setting=new.setting and employment_type=new.employment_type;
  if found then return new; end if;
  select s into new.report_slot from pg_catalog.generate_series(1,4) s where not exists(select 1 from public.pta_pay_insights r where r.user_id=new.user_id and r.report_slot=s) order by s limit 1;
  if new.report_slot is null then raise exception using errcode='PT004',message='Maximum 4 pay reports per account'; end if;
  return new;
end $$;
revoke all on function pta_pay_private.assign_slot() from public,anon,authenticated;
create trigger pta_pay_assign_slot before insert on public.pta_pay_insights for each row execute function pta_pay_private.assign_slot();
create table pta_pay_private.activity (singleton boolean primary key default true check(singleton), updated_at timestamptz not null);
revoke all on pta_pay_private.activity from public,anon,authenticated;
create function pta_pay_private.mark_activity() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' then
    if (old.state,old.setting,old.employment_type,old.rate,old.gas_reimbursement,old.experience_years) is not distinct from (new.state,new.setting,new.employment_type,new.rate,new.gas_reimbursement,new.experience_years) then return new; end if;
  end if;
  insert into pta_pay_private.activity(singleton,updated_at) values(true,pg_catalog.clock_timestamp()) on conflict(singleton) do update set updated_at=greatest(pta_pay_private.activity.updated_at,excluded.updated_at);
  return new;
end $$;
revoke all on function pta_pay_private.mark_activity() from public,anon,authenticated;
create trigger pta_pay_mark_activity after insert or update on public.pta_pay_insights for each row execute function pta_pay_private.mark_activity();
create function pta_pay_private.updated_until() returns timestamptz language sql stable security definer set search_path='' as $$
 select updated_at + interval '24 hours' from pta_pay_private.activity where singleton and updated_at > now()-interval '24 hours' and (select public.pta_is_member())
$$;
revoke all on function pta_pay_private.updated_until() from public,anon,authenticated;
grant execute on function pta_pay_private.updated_until() to authenticated;
create function public.pta_pay_updated_until() returns timestamptz language sql stable security invoker set search_path='' as $$select pta_pay_private.updated_until()$$;
revoke all on function public.pta_pay_updated_until() from public,anon,authenticated;
grant execute on function public.pta_pay_updated_until() to authenticated;
commit;