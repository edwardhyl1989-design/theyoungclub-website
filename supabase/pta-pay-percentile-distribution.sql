-- Anonymous setting-level percentile distributions and caller-owned markers only.
create or replace function pta_pay_private.pay_distribution()
returns table(setting text, rate_unit text, report_count bigint, percentiles jsonb, my_reports jsonb)
language plpgsql stable security definer set search_path='' as $$
begin
  if (select auth.uid()) is null or not coalesce((select public.pta_is_member()),false) then
    raise exception 'Verified community membership required' using errcode='42501';
  end if;
  return query
  with base as (
    select r.user_id,r.state,r.setting,
      coalesce(r.rate_unit,case when r.setting='Home Health' then 'visit' else 'hour' end) as unit,
      r.employment_type,r.rate
    from public.pta_pay_insights r
  ), ranked as (
    select b.*,
      count(*) over(partition by b.setting,b.unit) as n,
      rank() over(partition by b.setting,b.unit order by b.rate) as first_rank,
      count(*) over(partition by b.setting,b.unit,b.rate) as ties
    from base b
  )
  select b.setting,b.unit,count(*),
    pg_catalog.to_jsonb(pg_catalog.percentile_cont(array[0,.1,.25,.5,.75,.9,1]::double precision[]) within group(order by b.rate::double precision)),
    coalesce(jsonb_agg(jsonb_build_object('state',b.state,'employment_type',b.employment_type,'rate',b.rate,
      'percentile',case when b.n=1 then null else round(100.0*(b.first_rank-1+(b.ties-1)/2.0)/(b.n-1),2) end)
      order by b.rate,b.state,b.employment_type) filter(where b.user_id=(select auth.uid())), '[]'::jsonb)
  from ranked b group by b.setting,b.unit order by b.setting,b.unit;
end $$;
revoke all on function pta_pay_private.pay_distribution() from public,anon;
grant execute on function pta_pay_private.pay_distribution() to authenticated;
create or replace function public.pta_pay_distribution()
returns table(setting text, rate_unit text, report_count bigint, percentiles jsonb, my_reports jsonb)
language sql stable security invoker set search_path='' as $$
  select * from pta_pay_private.pay_distribution();
$$;
revoke all on function public.pta_pay_distribution() from public,anon;
grant execute on function public.pta_pay_distribution() to authenticated;
