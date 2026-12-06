-- Expose only approximate online membership among the current Club Highlights.
-- Keep the existing member presence table and its own-row policies private.
create schema if not exists tyc_highlight_private;
revoke all on schema tyc_highlight_private from public, anon, authenticated;
grant usage on schema tyc_highlight_private to authenticated;

create or replace function tyc_highlight_private.online_members(p_locale text)
returns table(member_id uuid)
language sql stable security definer
set search_path = ''
as $$
  with recent as (
    select p.author_id,p.kind,p.category,p.created_at,p.id
    from public.club_posts p
    where p.site_language = p_locale
    order by p.created_at desc,p.id desc
    limit 100
  ), latest_feed as (
    select distinct on (r.author_id) r.author_id,r.created_at,r.id
    from recent r
    where coalesce(r.kind,'') not in ('Workout','Challenge','Discussion','Poll')
      and coalesce(r.category,'') not in ('Ask a PTA','Ask a Personal Trainer','Ask a Pilates Instructor','Opinions','Work','Learning','Tips','Career & Education','Useful Resources')
    order by r.author_id,r.created_at desc,r.id desc
  ), highlights as (
    select f.author_id
    from latest_feed f
    join public.club_profiles cp on cp.user_id=f.author_id
    order by f.created_at desc,f.id desc
    limit 30
  )
  select h.author_id
  from highlights h
  join public.tyc_member_presence mp on mp.user_id=h.author_id
  where p_locale in ('en','ko')
    and (select auth.uid()) is not null
    and (select public.tyc_account_is_allowed())
    and mp.last_seen_at between statement_timestamp()-interval '150 seconds' and statement_timestamp()
    and not exists (select 1 from public.tyc_user_bans b where b.user_id=h.author_id);
$$;
revoke all on function tyc_highlight_private.online_members(text) from public, anon, authenticated;
grant execute on function tyc_highlight_private.online_members(text) to authenticated;

create or replace function public.tyc_club_highlight_online(p_locale text)
returns table(member_id uuid)
language sql stable security invoker
set search_path = ''
as $$
  select member_id from tyc_highlight_private.online_members(p_locale);
$$;
revoke all on function public.tyc_club_highlight_online(text) from public, anon, authenticated;
grant execute on function public.tyc_club_highlight_online(text) to authenticated;
