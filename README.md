# Nella

Nella is a Persian/English social network and messenger with a clean black-and-white identity, responsive layouts, and RTL/LTR support.

## Implemented frontend foundations

- React + TypeScript + Vite.
- Supabase Auth integration for email/password sign-up, sign-in, sign-out, and password reset (backend connection required).
- User profile editing backed by PostgreSQL (migration 001).
- Home feed with post composer for text and externally hosted image/video URLs.
- Post timeline, likes, and comments (migration 002).
- Public member discovery, Follow/Unfollow, follower counts, Following feed, and public profile pages with post grids (migration 003).
- Activity notifications for follows, likes, and comments (migration 004).
- Private saved posts with a dedicated Saved feed (migration 007).
- Row Level Security policies for profile and post ownership/visibility.
- Responsive desktop/mobile navigation and dark/light theme.

## Backend setup (not yet connected)

The current account and feed implementation uses Supabase client APIs. It will not work live until a compatible backend project is configured.

1. Configure `.env.local` from `.env.example` with the project URL and publishable key.
2. Run migrations in order: `supabase/migrations/001_profiles.sql`, `supabase/migrations/002_posts.sql`, then `supabase/migrations/003_follows.sql`, then `supabase/migrations/004_notifications.sql`, then `supabase/migrations/005_security_hardening.sql`, then `supabase/migrations/006_notification_permissions.sql`, and finally `supabase/migrations/007_saved_posts.sql`.
3. Configure Auth site and redirect URLs.
4. Install dependencies and run `npm run build` / `npm run dev`.

Only a publishable key belongs in frontend environment variables. Never put service-role or secret keys in frontend code or GitHub.

## Current limitations

- Media is currently referenced by URL; direct upload/storage integration is not implemented.
- Feed currently lists recent visible posts; personalized Following/For You ranking is not implemented.
- Messaging, stories, reels, calls, cloud, AI, admin, billing, moderation workflows, and production deployment remain future stages.
- End-to-end tests have not been run because no backend credentials/project are configured.
