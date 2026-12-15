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

1. Create a Supabase project and copy its Project URL and publishable key (never use the service-role/secret key).
2. Paste the complete contents of `supabase/setup.sql` into the Supabase SQL Editor and run it once. It combines migrations 001–007 in the correct order. The individual migration files remain available in `supabase/migrations/`.
3. Add GitHub Actions repository variables named `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` with the matching Supabase values, then redeploy the Pages workflow.
4. Configure Supabase Auth Site URL as `https://gwenstacy1x.github.io` and add `https://gwenstacy1x.github.io/Nella-/` as a redirect URL.
5. For local development, configure `.env.local` from `.env.example`, then run `npm run build` / `npm run dev`.

Only a publishable key belongs in frontend environment variables. Never put service-role or secret keys in frontend code or GitHub.

## Current limitations

- Media is currently referenced by URL; direct upload/storage integration is not implemented.
- Feed currently lists recent visible posts; personalized Following/For You ranking is not implemented.
- Messaging, stories, reels, calls, cloud, AI, admin, billing, moderation workflows, and production deployment remain future stages.
- End-to-end tests have not been run because no backend credentials/project are configured.
