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
