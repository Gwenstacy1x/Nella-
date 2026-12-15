-- Nella complete database setup
-- Paste this entire file into Supabase SQL Editor and run it once.
-- Includes migrations 001 through 007 in their required order.


-- =====================================================
-- 001_profiles.sql
-- =====================================================
-- Nella account and profile foundation
-- Run this file once in Supabase SQL Editor.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  display_name text not null default '',
  bio text not null default '',
  avatar_url text,
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[a-zA-Z0-9_]{3,24}$'),
  constraint profiles_display_name_length check (char_length(display_name) <= 60),
  constraint profiles_bio_length check (char_length(bio) <= 160)
);

create unique index if not exists profiles_username_lower_unique
  on public.profiles (lower(username));

alter table public.profiles enable row level security;

grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;

drop policy if exists "Public profiles are visible" on public.profiles;
create policy "Public profiles are visible"
  on public.profiles for select
  using (is_public = true or (select auth.uid()) = id);

drop policy if exists "Users create their own profile" on public.profiles;
create policy "Users create their own profile"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users update their own profile" on public.profiles;
create policy "Users update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create or replace function public.handle_new_nella_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_username text;
  safe_username text;
begin
  requested_username := coalesce(new.raw_user_meta_data ->> 'username', split_part(coalesce(new.email, 'member'), '@', 1));
  safe_username := lower(regexp_replace(requested_username, '[^a-zA-Z0-9_]', '', 'g'));
  safe_username := left(safe_username, 15);
  if length(safe_username) < 3 then
    safe_username := 'user';
  end if;

  if exists (select 1 from public.profiles p where lower(p.username) = safe_username) then
    safe_username := left(safe_username, 15) || '_' || left(replace(new.id::text, '-', ''), 8);
  end if;

  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    safe_username,
    coalesce(new.raw_user_meta_data ->> 'display_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_nella_auth_user_created on auth.users;
create trigger on_nella_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_nella_user();


-- =====================================================
-- 002_posts.sql
-- =====================================================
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


-- =====================================================
-- 003_follows.sql
-- =====================================================
-- Nella follow graph and Following feed
create table if not exists public.follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  following_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint follows_no_self_follow check (follower_id <> following_id)
);
create index if not exists follows_following_idx on public.follows(following_id, created_at desc);
create index if not exists follows_follower_idx on public.follows(follower_id, created_at desc);

alter table public.follows enable row level security;
grant select, insert, delete on public.follows to authenticated;

drop policy if exists "Members read related follows" on public.follows;
create policy "Members read related follows" on public.follows for select to authenticated
using (follower_id = (select auth.uid()) or following_id = (select auth.uid()));

drop policy if exists "Members follow as themselves" on public.follows;
create policy "Members follow as themselves" on public.follows for insert to authenticated
with check (follower_id = (select auth.uid()) and follower_id <> following_id);

drop policy if exists "Members unfollow themselves" on public.follows;
create policy "Members unfollow themselves" on public.follows for delete to authenticated
using (follower_id = (select auth.uid()));

-- Maintain public aggregate counts without exposing the private follow graph.
alter table public.profiles
  add column if not exists follower_count integer not null default 0,
  add column if not exists following_count integer not null default 0;

create or replace function public.update_nella_follow_counts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.profiles set following_count = following_count + 1 where id = new.follower_id;
    update public.profiles set follower_count = follower_count + 1 where id = new.following_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.profiles set following_count = greatest(0, following_count - 1) where id = old.follower_id;
    update public.profiles set follower_count = greatest(0, follower_count - 1) where id = old.following_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists on_nella_follow_counts on public.follows;
create trigger on_nella_follow_counts
  after insert or delete on public.follows
  for each row execute procedure public.update_nella_follow_counts();


-- =====================================================
-- 004_notifications.sql
-- =====================================================
-- Nella activity notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('follow','like','comment')),
  post_id uuid references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint notifications_not_self check (recipient_id <> actor_id)
);
create index if not exists notifications_recipient_created_idx on public.notifications(recipient_id, created_at desc);
alter table public.notifications enable row level security;
grant select, update on public.notifications to authenticated;
drop policy if exists "Members read own notifications" on public.notifications;
create policy "Members read own notifications" on public.notifications for select to authenticated
using (recipient_id = (select auth.uid()));
drop policy if exists "Members mark own notifications read" on public.notifications;
create policy "Members mark own notifications read" on public.notifications for update to authenticated
using (recipient_id = (select auth.uid())) with check (recipient_id = (select auth.uid()));

create or replace function public.create_nella_notification()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare target_id uuid;
begin
  if tg_table_name = 'follows' then
    target_id := new.following_id;
    if new.follower_id <> target_id then
      insert into public.notifications(recipient_id,actor_id,kind)
      values(target_id,new.follower_id,'follow');
    end if;
  elsif tg_table_name = 'post_likes' then
    select user_id into target_id from public.posts where id = new.post_id;
    if target_id is not null and target_id <> new.user_id then
      insert into public.notifications(recipient_id,actor_id,kind,post_id)
      values(target_id,new.user_id,'like',new.post_id);
    end if;
  elsif tg_table_name = 'post_comments' then
    select user_id into target_id from public.posts where id = new.post_id;
    if target_id is not null and target_id <> new.user_id then
      insert into public.notifications(recipient_id,actor_id,kind,post_id)
      values(target_id,new.user_id,'comment',new.post_id);
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists notify_nella_follow on public.follows;
create trigger notify_nella_follow after insert on public.follows for each row execute procedure public.create_nella_notification();
drop trigger if exists notify_nella_like on public.post_likes;
create trigger notify_nella_like after insert on public.post_likes for each row execute procedure public.create_nella_notification();
drop trigger if exists notify_nella_comment on public.post_comments;
create trigger notify_nella_comment after insert on public.post_comments for each row execute procedure public.create_nella_notification();


-- =====================================================
-- 005_security_hardening.sql
-- =====================================================
-- Tighten visibility checks for likes and comments on private profiles.
-- This migration replaces the permissive policies from 002_posts.sql.
drop policy if exists "Members read likes" on public.post_likes;
create policy "Members read likes" on public.post_likes
for select to authenticated
using (
  exists (
    select 1
    from public.posts p
    join public.profiles profile on profile.id = p.user_id
    where p.id = post_likes.post_id
      and (profile.is_public = true or profile.id = (select auth.uid()))
  )
);

drop policy if exists "Members like as themselves" on public.post_likes;
create policy "Members like as themselves" on public.post_likes
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.posts p
    join public.profiles profile on profile.id = p.user_id
    where p.id = post_likes.post_id
      and (profile.is_public = true or profile.id = (select auth.uid()))
  )
);

drop policy if exists "Members read comments" on public.post_comments;
create policy "Members read comments" on public.post_comments
for select to authenticated
using (
  exists (
    select 1
    from public.posts p
    join public.profiles profile on profile.id = p.user_id
    where p.id = post_comments.post_id
      and (profile.is_public = true or profile.id = (select auth.uid()))
  )
);

drop policy if exists "Members add own comments" on public.post_comments;
create policy "Members add own comments" on public.post_comments
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.posts p
    join public.profiles profile on profile.id = p.user_id
    where p.id = post_comments.post_id
      and (profile.is_public = true or profile.id = (select auth.uid()))
  )
);


-- =====================================================
-- 006_notification_permissions.sql
-- =====================================================
-- Notifications are immutable to clients except for their read timestamp.
revoke update on table public.notifications from authenticated;
grant update (read_at) on table public.notifications to authenticated;


-- =====================================================
-- 007_saved_posts.sql
-- =====================================================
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

drop policy if exists "Users read own saved posts" on public.saved_posts;
create policy "Users read own saved posts" on public.saved_posts
for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Users save visible posts" on public.saved_posts;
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

drop policy if exists "Users unsave own posts" on public.saved_posts;
create policy "Users unsave own posts" on public.saved_posts
for delete to authenticated using (user_id = (select auth.uid()));

