create table public.tyc_blog_comment_read_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  seen_at timestamptz not null
);
alter table public.tyc_blog_comment_read_state enable row level security;
revoke all on public.tyc_blog_comment_read_state from public, anon, authenticated;
grant select, insert, update on public.tyc_blog_comment_read_state to authenticated;
create policy blog_comment_read_state_select
  on public.tyc_blog_comment_read_state for select to authenticated
  using ((select auth.uid()) = user_id and (select public.tyc_has_staff_scope('full')));
create policy blog_comment_read_state_insert
  on public.tyc_blog_comment_read_state for insert to authenticated
  with check ((select auth.uid()) = user_id and (select public.tyc_has_staff_scope('full')) and seen_at <= now());
create policy blog_comment_read_state_update
  on public.tyc_blog_comment_read_state for update to authenticated
  using ((select auth.uid()) = user_id and (select public.tyc_has_staff_scope('full')))
  with check ((select auth.uid()) = user_id and (select public.tyc_has_staff_scope('full')) and seen_at <= now());

create function public.tyc_mark_blog_comments_read(p_seen_at timestamptz)
returns timestamptz
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_seen timestamptz;
begin
  if v_uid is null or not public.tyc_has_staff_scope('full') then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_seen_at is null or not isfinite(p_seen_at) or p_seen_at > now() then
    raise exception 'Invalid read watermark' using errcode = '22023';
  end if;
  insert into public.tyc_blog_comment_read_state as s (user_id, seen_at)
    values (v_uid, p_seen_at)
    on conflict (user_id) do update
      set seen_at = greatest(s.seen_at, excluded.seen_at)
    returning s.seen_at into v_seen;
  return v_seen;
end;
$$;
revoke all on function public.tyc_mark_blog_comments_read(timestamptz) from public, anon, authenticated;
grant execute on function public.tyc_mark_blog_comments_read(timestamptz) to authenticated;
