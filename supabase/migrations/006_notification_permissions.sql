-- Notifications are immutable to clients except for their read timestamp.
revoke update on table public.notifications from authenticated;
grant update (read_at) on table public.notifications to authenticated;
