-- Private per-user bookmarks. A user can only see and manage their own saved posts.
create table if not exists public.saved_posts (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index if not exists saved_posts_user_created_idx on public.saved_posts(user_id, created_at desc);
alter table public.saved_posts enable row level security;
grant select, insert, delete on public.saved_posts to authenticated;

create policy "Users read own saved posts" on public.saved_posts
for select to authenticated using (user_id = (select auth.uid()));

create policy "Users save visible posts" on public.saved_posts
for insert to authenticated with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.posts p
    join public.profiles profile on profile.id = p.user_id
    where p.id = saved_posts.post_id
      and (profile.is_public = true or profile.id = (select auth.uid()))
  )
);

create policy "Users unsave own posts" on public.saved_posts
for delete to authenticated using (user_id = (select auth.uid()));
