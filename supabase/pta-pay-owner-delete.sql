begin;
-- A verified licensed PTA may delete only their own pay report.
grant delete on public.pta_pay_insights to authenticated;
drop policy if exists pta_pay_licensed_delete on public.pta_pay_insights;
create policy pta_pay_licensed_delete on public.pta_pay_insights for delete to authenticated
using (
  user_id = (select auth.uid())
  and (select public.tyc_account_is_allowed())
  and exists (
    select 1 from public.pta_members m
    where m.user_id = (select auth.uid())
      and m.membership_status = 'approved' and m.member_type = 'PTA'
  )
);
commit;