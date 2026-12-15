# Nella

Nella is a Persian/English social network and messenger with a clean black-and-white identity, responsive layouts, and RTL/LTR support.

## Current implementation

- React + TypeScript + Vite frontend.
- Supabase Auth integration for email/password sign-up, sign-in, sign-out, and password reset.
- User profile editing backed by PostgreSQL.
- Row Level Security policies for profile visibility and ownership.
- Safe configuration guard: the app shows setup instructions until backend credentials are supplied.

## Backend setup (required for live accounts)

1. Create a Supabase project.
2. Copy `.env.example` to `.env.local`.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from your Supabase project.
4. Open Supabase Dashboard → SQL Editor and run `supabase/migrations/001_profiles.sql`.
5. In Supabase Auth settings, configure the site URL and allowed redirect URLs for your local/deployed app.
6. Install dependencies and run `npm run dev`.

Only the publishable key belongs in frontend environment variables. Never put a Supabase service-role or secret key in this repository or browser code.

## Scripts

- `npm run dev` — local development server
- `npm run typecheck` — TypeScript check
- `npm run build` — production build

## Delivery status

Authentication and profile code is integrated but requires a Supabase project, credentials, and the SQL migration before it can be exercised end-to-end. Posts, feeds, media, messaging, calls, cloud, AI, admin, billing, and production deployment remain future stages and are not represented as complete.
