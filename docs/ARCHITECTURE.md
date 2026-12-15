# Nella — Initial Architecture

## Frontend foundation
- React + TypeScript + Vite
- Responsive web shell
- Centralized design tokens through CSS variables
- Primary sections: Explore, Tweets, Messages, Notifications, Profile
- Persian/English localization and RTL support are planned as first-class features

## Backend target
The backend has not yet been provisioned. The implementation should use a managed PostgreSQL database, secure server-side authorization, object storage for media, and realtime transport for chat and notifications.

## Core data domains
- users, profiles, sessions
- follows, blocks, mutes
- posts, media, comments, reactions, bookmarks
- conversations, conversation_members, messages, message_receipts
- notifications, reports, moderation_actions
- subscriptions, entitlements, audit_events

## Security boundaries
- Never store plaintext passwords; use a proven identity provider or secure password hashing.
- Never expose service-role keys or secrets in browser code.
- Enforce authorization in the backend/database, not only in the UI.
- Do not provide administrators access to users' passwords or private encryption keys.
- End-to-end encryption must use a reviewed protocol/library; do not invent cryptography.
- Calls require a real WebRTC/signaling implementation and operational monitoring.

## Delivery sequence
1. UI foundation (current)
2. Auth, profile, account settings, localization
3. Database schema, policies, and user relationships
4. Posts, feed, reactions, comments, bookmarks
5. Persistent direct/group messaging and realtime updates
6. Uploads, notifications, search, moderation/reporting
7. Tests, security review, deployment and operational docs

## Current limitations
The first scaffold is a frontend shell only. It is not yet a functioning social network, does not persist data, and does not provide real authentication or messaging.
