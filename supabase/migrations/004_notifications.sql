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
