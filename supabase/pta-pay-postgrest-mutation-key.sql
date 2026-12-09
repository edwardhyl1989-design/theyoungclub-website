begin;
-- PostgREST includes all primary-key columns in mutation RETURNING, even
-- for a response that selects only state. The existing owner-only SELECT
-- RLS policy restricts user_id to the signed-in owner's own rows.
grant select (user_id) on public.pta_pay_insights to authenticated;
commit;