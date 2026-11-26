# Campus SkillHub 2.0 — progress

Last updated: 2026-11-26

## Phase status

| Phase | Name | Status |
| --- | --- | --- |
| 1 | Project audit | Complete. See `docs/PHASE-1-AUDIT.md` |
| 2 | Architecture foundation | Complete |
| 3 | Design system and homepage | Complete |
| 4 | Users and providers | Complete |
| 5 | Social network | Implemented; live Firebase verification pending |
| 6 | Recruitment | Implemented; live Firebase verification pending |
| 7 | Messaging, notifications, calling | Implemented; provider and live Firebase verification pending |
| 8 | AI assistant | Implemented; provider verification pending |
| 9 | Super admin | Not started |
| 10 | Payments and security rules | Not started |
| 11 | Regression testing | Not started |

Phase 2 completed the shared auth/Firebase/data-model foundation. Phase 3 updated the shared shell and marketplace discovery screens.

## What was verified in phase 1

- Source routes, Firebase usage, auth, and payment flow were read.
- `npx next build` compiled, then failed collecting `/dashboard/profile` because `AUTH_FIREBASE_PROJECT_ID` is unset.
- `npx next lint` has no ESLint config and drops into an interactive prompt.
- `node_modules` is installed. `framer-motion` is present as a transitive dependency of `motion`.

## Files created in phase 1

- `docs/PHASE-1-AUDIT.md`
- `docs/PROGRESS.md`

No existing application file was modified.

## Phase 2 completed

- Added `.env.example` and expanded `.gitignore` so root and environment-specific secret files stay untracked.
- Reused one Firebase client app and made Firebase Admin initialization lazy when credentials are absent.
- Kept Auth.js on the existing Google and Firestore adapter path when Admin credentials are configured.
- Added capability boundaries, collection names, and backward-compatible document defaults.
- Documented legacy and target schemas plus migration and authorization rules in `docs/DATA-MODEL.md`.
- Added a non-interactive Next.js ESLint configuration and declared the lint dependencies.
- No Firestore documents or security rules were changed.

## Phase 2 verification

- `npm run lint` passes with no warnings or errors.
- `npm run build` passes with the configured local environment.
- `npm run build` also passes when Firebase Admin credentials and Auth.js secrets are blanked.
- `npm install` reported 32 dependency advisories (1 low, 11 moderate, 12 high, 8 critical). They have not been triaged or auto-fixed in this phase.

## Files changed in phase 2

- `.gitignore`, `.env.example`, `.eslintrc.json`, `package.json`
- `auth.js`, `config/firebaseconfig.js`
- `lib/auth/capabilities.js`, `lib/db/collections.js`, `lib/db/defaults.js`
- `lib/firebase/admin.js`, `lib/firebase/client.js`
- `docs/DATA-MODEL.md`, `docs/PROGRESS.md`

## Phase 3 completed

- Added light and dark theme tokens, persisted a user theme choice, and applied reduced-motion handling.
- Added reusable button, card, text field, skeleton, empty-state, and keyboard-aware modal components.
- Made the navbar session-aware, responsive, and linked to working routes. Replaced placeholder footer controls with real navigation.
- Rebuilt the homepage and services gallery around the existing `/api/services` route. Firestore listings are returned when available; the original catalogue is clearly labelled as examples when Firestore has no records or Admin access is absent.
- Reworked the About page to remove unsupported AI/contact claims and use working navigation.
- Removed build-time Google Fonts downloads so a clean production build does not require network access.
- Existing payment and profile flows remain on their legacy screens pending their later phases.

## Files changed in phase 3

- `app/globals.css`, `app/layout.js`, `app/providers.js`, `app/page.js`
- `app/api/services/route.js`, `app/dashboard/about/page.js`, `app/dashboard/services/page.js`
- `components/Navbar.js`, `components/Footer.js`, `components/ui/`
- `app/dashboard/procced-pay/page.js`, `app/dashboard/transactions/page.js`
- `docs/PROGRESS.md`

## Phase 3 verification

- `npm run lint` passes with no warnings or errors.
- `npm run build` passes with the configured local environment.
- `npm run build` also passes when Firebase Admin credentials and Auth.js secrets are blanked.

## Phase 4 completed

- Added server-authenticated profile reads and constrained profile updates with a transactional unique username registry.
- Added self-service provider/recruiter capability activation while keeping organisation, moderator, and super-admin assignments server-only.
- Added owner-checked service create, edit, pause, resume, and removal endpoints; the provider dashboard now uses those endpoints and real listings.
- Added public professional profile pages with public services and student posts, plus profile editing and a completion indicator.
- Replaced the fake email/password login form with the existing Google sign-in flow and honest setup state.

## Phase 4 verification

- `npm run lint` passes with no warnings or errors.
- `npm run build` passes with the configured local environment.

## Phase 5 in progress

- Added an authenticated paginated student feed with text posts, project showcases, professional articles, hashtag search, and recent topic discovery.
- Added persistent likes, comments and one-level replies, follows, bookmarks, reposts, and post reports. Duplicate interactions use deterministic IDs or transaction checks.
- Added post editing and soft deletion, public profile post views, username mentions, and search over a bounded recent window.
- Added server-side Firebase Storage uploads with image/video signature checks, 8 MB image and 20 MB video limits, per-user object paths, and ownership checks. Uploads require `AUTH_FIREBASE_STORAGE_BUCKET`.
- Added Firestore composite index declarations in `firestore.indexes.json` for comments, saved posts, and public profile post ordering. The indexes still need deployment to Firebase.

## Phase 5 limitations

- Media uploads require a configured Firebase Storage bucket. No Storage rules were inspected or deployed; the upload route writes through Firebase Admin and checks session ownership.
- Search checks the latest 100 posts. Trending topics are computed from the latest 200 posts.
- User mentions link to public usernames. Mention notifications and username autocomplete are not implemented.
- Notifications, media transcoding, and global API rate limiting are not included in this phase.

## Phase 5 verification

- `npm run lint` passes with no warnings or errors.
- `npm run build` passes with `AUTH_FIREBASE_PROJECT_ID`, `AUTH_FIREBASE_CLIENT_EMAIL`, `AUTH_FIREBASE_PRIVATE_KEY`, and `AUTH_SECRET` blanked.
- No live Firestore or Storage requests were made; configured indexes and bucket access remain unverified.

## Phase 6 implemented

- Added recruiter-owned company profiles and job, internship, and freelance listings with public opportunity discovery and bounded search.
- Added duplicate-safe student applications, private application history, reviewer-only application access, and server-checked status transitions.
- Added public talent search by name, skills, experience text, university, and availability. Candidate responses omit email and other private adapter fields.
- Added recruiter shortlists with private notes and interview scheduling records linked to the owning application.
- Added public company pages and recruiter/student dashboard screens.
- Added Firestore index declarations for opportunity, application, shortlist, and interview queries. They require deployment before live use.

## Phase 6 limitations

- Company profiles remain unverified until a later admin workflow reviews them.
- Applications include a safe public profile snapshot and proposal; CV upload and private document access are not implemented.
- Interview records capture time and planned format. Voice/video rooms and applicant notifications belong to Phase 7.
- Candidate search and shortlist loading are bounded to recent pages; there is no external search index or global API rate limiter.
- No live Firestore queries or writes were run; only lint and production build checks have been run.

## Phase 6 verification

- `npm run lint` passes with no warnings or errors.
- `npm run build` passes with Auth.js and Firebase Admin credentials blanked.

## Phase 7 implemented

- Added participant-authorized one-to-one and group conversations, live message and typing streams, paginated history, unread counts, read receipts, and per-user archive/restore.
- Added image and PDF attachments with server-side ownership and file-signature validation, plus one-level message replies and conversation reports.
- Added user blocks and enforced them before direct conversation creation, message sending, and calls.
- Added persistent in-app notifications for follows, likes, comments, messages, application status changes, interview invitations, and calls. The navigation bell streams updates and the notifications page supports paging and read state.
- Added LiveKit call room and token APIs, participant-only access, incoming call notifications, audio/video, screen share, connection quality, and device-permission errors. LiveKit credentials and room management stay server-side.
- Added Firestore index declarations for conversation and notification queries. These indexes require deployment before live use.

## Phase 7 limitations

- LiveKit calls and Firebase Storage attachments require configured credentials/bucket. No live provider or Firestore operation was made during implementation.
- Message attachments support JPEG, PNG, WebP, GIF, and PDF, with 8 MB image and 10 MB PDF limits. Office document formats and video attachments are not supported in messages.
- Typing state expires in the UI after eight seconds. Durable online presence, notification preferences, and Firebase Cloud Messaging push delivery are not implemented.
- Notification event streams and active message lists are bounded to recent records; older notifications and messages use paginated APIs.
- Block enforcement applies to messaging and call initiation. It does not hide public profiles or posts.

## Phase 7 verification

- `npm run lint` passes with no warnings or errors.
- `npm run build` passes with Auth.js and Firebase Admin credentials blanked. Messages and notifications are request-rendered.
- No live Firestore, Firebase Storage, or LiveKit requests were made; credentials and deployed indexes remain unverified.

## Phase 8 implemented

- Added a global, route-aware AI assistant for career, profile, service, recruiter, marketplace search, social writing, and platform support.
- Added authenticated `GET` and `POST /api/ai` routes with server-side SpaceXAI Responses API access, input validation, provider timeouts, safe error messages, and no stored model responses.
- Added server-authorized context: own profile/service data, public active opportunities, public marketplace listings, and public candidate fields for recruiters. Source cards use exact values from Firestore and can be dismissed.
- Added a transactional limit of 20 requests per user per hour. When the provider key is missing, the assistant displays a disabled state and the rest of the platform remains available.

## Phase 8 limitations

- SpaceXAI credentials are not configured, so provider responses have not been live-verified. Model calls use `grok-4.7` by default and can be changed with `SPACEXAI_MODEL`.
- Recommendations use bounded recent Firestore queries; they are not a semantic vector search and may miss older records. The assistant cannot submit profile, service, post, or job edits on the user's behalf.

## Known limitations

- Firestore console rules and live documents were not inspected.
- Payment, LiveKit, and AI providers are not configured. Provider-dependent screens must continue to show setup states until keys are supplied.
- The working tree contains a committed copy of Git internals (`objects/`, `refs/`, `HEAD`, and related files). Cleanup needs an explicit decision before those tracked paths are removed.
- `/pra/practice` is a leftover calculator. It still routes. Removal needs an explicit decision.
- `/dashboard/procced-pay` is a live misspelled path and must keep working.
- The payment, profile, and transaction screens have not yet moved to the new shared visual system.

## External setup still required from the owner

- `.env.local` with `AUTH_SECRET`, Google OAuth client, and Firebase Admin service account.
- Firebase Auth (Google provider) and Firestore enabled on project `my-project-91c7a`, or a replacement project if you choose to split environments.
- Deploy `firestore.indexes.json` and configure `AUTH_FIREBASE_STORAGE_BUCKET` before enabling uploads and the new compound queries in a live project.
- Configure the LiveKit credentials to enable voice/video calls. Paystack and SpaceXAI credentials are needed for their later phases.

## Next step

Continue with Phase 8 AI assistant; return to live Firebase verification when the project rules, indexes, and bucket configuration are available.
