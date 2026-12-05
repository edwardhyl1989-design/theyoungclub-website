alter table public.fitness_posts add column audience text not null default 'en' check(audience in ('en','ko'));
create index fitness_posts_audience_created_idx on public.fitness_posts(audience,created_at desc);
grant insert(audience) on public.fitness_posts to authenticated;