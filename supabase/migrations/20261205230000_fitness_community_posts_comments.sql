create table public.fitness_posts (
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 category text not null check(category in ('General Discussion','Personal Training','Pilates','Study & Certifications','Career & Business')),
 title text not null check(char_length(btrim(title)) between 1 and 180),
 body text not null check(char_length(btrim(body)) between 1 and 12000),
 created_at timestamptz not null default now()
);
create table public.fitness_comments (
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references public.fitness_posts(id) on delete cascade,
 author_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 body text not null check(char_length(btrim(body)) between 1 and 4000),
 created_at timestamptz not null default now()
);
create index fitness_posts_created_idx on public.fitness_posts(created_at desc);
create index fitness_posts_author_idx on public.fitness_posts(author_id);
create index fitness_comments_post_idx on public.fitness_comments(post_id,created_at);
create index fitness_comments_author_idx on public.fitness_comments(author_id);
alter table public.fitness_posts enable row level security;
alter table public.fitness_comments enable row level security;
revoke all on public.fitness_posts, public.fitness_comments from public, anon, authenticated;
grant select on public.fitness_posts,public.fitness_comments to anon,authenticated;
grant insert(category,title,body),update(category,title,body) on public.fitness_posts to authenticated;
grant insert(post_id,body),update(body) on public.fitness_comments to authenticated;
grant delete on public.fitness_posts,public.fitness_comments to authenticated;
grant all on public.fitness_posts,public.fitness_comments to service_role;
create policy fitness_posts_read on public.fitness_posts for select to anon,authenticated using(true);
create policy fitness_comments_read on public.fitness_comments for select to anon,authenticated using(true);
create policy fitness_posts_write on public.fitness_posts for insert to authenticated with check(author_id=(select auth.uid()) and (select public.tyc_account_is_allowed()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
create policy fitness_comments_write on public.fitness_comments for insert to authenticated with check(author_id=(select auth.uid()) and (select public.tyc_account_is_allowed()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
create policy fitness_posts_edit on public.fitness_posts for update to authenticated using((select public.tyc_account_is_allowed()) and (author_id=(select auth.uid()) or (select public.tyc_has_staff_scope('community')))) with check((select public.tyc_account_is_allowed()) and (author_id=(select auth.uid()) or (select public.tyc_has_staff_scope('community'))));
create policy fitness_comments_edit on public.fitness_comments for update to authenticated using((select public.tyc_account_is_allowed()) and (author_id=(select auth.uid()) or (select public.tyc_has_staff_scope('community')))) with check((select public.tyc_account_is_allowed()) and (author_id=(select auth.uid()) or (select public.tyc_has_staff_scope('community'))));
create policy fitness_posts_delete on public.fitness_posts for delete to authenticated using((select public.tyc_account_is_allowed()) and (author_id=(select auth.uid()) or (select public.tyc_has_staff_scope('community'))));
create policy fitness_comments_delete on public.fitness_comments for delete to authenticated using((select public.tyc_account_is_allowed()) and (author_id=(select auth.uid()) or (select public.tyc_has_staff_scope('community'))));