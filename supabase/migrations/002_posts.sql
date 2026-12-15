-- Nella posts, likes and comments foundation
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null default '',
  media_url text,
  media_type text check (media_type in ('image','video') or media_type is null),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint posts_body_length check (char_length(body) <= 2000),
  constraint posts_content_required check (char_length(trim(body)) > 0 or media_url is not null)
);
create index if not exists posts_created_at_idx on public.posts(created_at desc);
create index if not exists posts_user_created_idx on public.posts(user_id, created_at desc);

create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id,user_id)
);
create index if not exists post_likes_user_idx on public.post_likes(user_id);

create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists post_comments_post_created_idx on public.post_comments(post_id,created_at);

alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_comments enable row level security;

grant select,insert,update,delete on public.posts to authenticated;
grant select,insert,delete on public.post_likes to authenticated;
grant select,insert,delete on public.post_comments to authenticated;

drop policy if exists "Members read visible posts" on public.posts;
create policy "Members read visible posts" on public.posts for select to authenticated
using (exists (select 1 from public.profiles p where p.id=user_id and (p.is_public=true or p.id=(select auth.uid()))));
drop policy if exists "Members create own posts" on public.posts;
create policy "Members create own posts" on public.posts for insert to authenticated with check (user_id=(select auth.uid()));
drop policy if exists "Members edit own posts" on public.posts;
create policy "Members edit own posts" on public.posts for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
drop policy if exists "Members delete own posts" on public.posts;
create policy "Members delete own posts" on public.posts for delete to authenticated using (user_id=(select auth.uid()));

drop policy if exists "Members read likes" on public.post_likes;
create policy "Members read likes" on public.post_likes for select to authenticated using (exists (select 1 from public.posts p where p.id=post_id));
drop policy if exists "Members like as themselves" on public.post_likes;
create policy "Members like as themselves" on public.post_likes for insert to authenticated with check (user_id=(select auth.uid()));
drop policy if exists "Members remove own likes" on public.post_likes;
create policy "Members remove own likes" on public.post_likes for delete to authenticated using (user_id=(select auth.uid()));

drop policy if exists "Members read comments" on public.post_comments;
create policy "Members read comments" on public.post_comments for select to authenticated using (exists (select 1 from public.posts p where p.id=post_id));
drop policy if exists "Members add own comments" on public.post_comments;
create policy "Members add own comments" on public.post_comments for insert to authenticated with check (user_id=(select auth.uid()));
drop policy if exists "Members delete own comments" on public.post_comments;
create policy "Members delete own comments" on public.post_comments for delete to authenticated using (user_id=(select auth.uid()));
