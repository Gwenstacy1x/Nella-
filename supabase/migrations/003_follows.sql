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
