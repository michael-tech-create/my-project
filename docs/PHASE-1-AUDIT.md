# Campus SkillHub 2.0 — Phase 1 technical audit

Date: 2026-11-26
Scope: full repository inspection. No application rewrite in this phase.
Build checked: `npx next build` (Next.js 15.5.4). Lint checked: `npx next lint`.

## Executive summary

Campus SkillHub is a small Next.js 15 App Router app with a working visual shell, Google sign-in wiring, a Firestore-backed service form, and a client-side payment confirmation flow. It is not yet a multi-vendor marketplace, social network, recruiter platform, or admin system.

The homepage marketplace and the provider dashboard do not share data. Payments are recorded as `verified` from the browser. There are no Firestore or Storage security rules in the repo, no route protection, and no super-admin boundary. A production build compiles the pages, then fails while collecting page data because Firebase Admin credentials are not configured.

Preserve the existing routes, the indigo visual direction, NextAuth Google login, and the Firestore collections already in use. Rebuild the data and authorization model around them before adding social, recruiting, calling, or AI features.

## What exists today

| Area | Status |
| --- | --- |
| Stack | Next.js 15.5.4, React 19.1.0, JavaScript, Tailwind CSS 4, MUI 7 on two screens, Framer Motion, React Icons, Firebase client 12, Firebase Admin 12, NextAuth 5 beta, Auth.js Firestore adapter |
| Auth | Google only, through NextAuth. Email/password form is visual only |
| Marketplace homepage | Hard-coded list from `GET /api/services`. Search and category filter work in the browser |
| Provider "dashboard" | `/dashboard` reads and creates Firestore `services` documents. No owner, price, images, or edit/delete |
| Services gallery | `/dashboard/services` is a static image page. "Learn more" does nothing |
| Payments | Query-string flow. Hard-coded Access Bank details. Client writes `transactions` with `status: "verified"` |
| Transactions | Real-time listener on the entire `transactions` collection |
| Profile | Server-rendered NextAuth session card and sign-out. No profile document |
| About | Marketing page. Claims AI matching that does not exist |
| Practice page | Calculator at `/pra/practice`. Unrelated to the product |

There is no messaging, social feed, jobs, companies, reviews, notifications, admin, AI, LiveKit, Paystack, or Flutterwave code.

## Route map

| Route | File | Works today | Notes |
| --- | --- | --- | --- |
| `/` | `app/page.js` | Yes, against fake API data | Client component. Does not read Firestore |
| `/auth/login` | `app/auth/login/page.js` | Google only, and only when env is set | Email form has no action |
| `/dashboard` | `app/dashboard/page.js` | Firestore create/list if rules allow | Unauthenticated. No `providerId` |
| `/dashboard/services` | `app/dashboard/services/page.js` | Static gallery | Buttons have no destination |
| `/dashboard/about` | `app/dashboard/about/page.js` | Static page | Contact details are placeholders |
| `/dashboard/payment` | `app/dashboard/payment/page.js` | Shows query params | No price, no order |
| `/dashboard/procced-pay` | `app/dashboard/procced-pay/page.js` | Writes a "verified" transaction | Typo is part of the live URL. Keep it |
| `/dashboard/payment-success` | `app/dashboard/payment-success/page.js` | Renders success from the query string | Success is not proof of payment |
| `/dashboard/transactions` | `app/dashboard/transactions/page.js` | Lists every transaction | No user filter. Listener is cleaned up |
| `/dashboard/profile` | `app/dashboard/profile/page.js` | Session card when auth can initialize | Build fails without Admin credentials |
| `/pra/practice` | `app/pra/practice/page.js` | Calculator | Uses `Function()` to evaluate input |
| `GET/POST /api/auth/[...nextauth]` | `app/api/auth/[...nextauth]/route.js` | Wired to `auth.js` | Fails without Admin service account |
| `GET /api/services` | `app/api/services/route.js` | Returns seven hard-coded services | Not Firestore |
| `GET/POST /api/payment` | `app/api/payment/route.js` | In-memory array | Unused by the UI. Resets on restart. No auth |

Navbar "Get Started" has no link. Footer legal rows and social icons are not links. `app/providers.js` is empty and is not mounted in `app/layout.js`.

## Architecture

```
app/layout.js          Navbar + page + Footer. Fixed header, no offset
app/page.js            Homepage marketplace (API, not Firestore)
app/dashboard/page.js  Service writer (Firestore)
config/firebaseconfig.js   Client SDK, config hard-coded
auth.js                NextAuth + Firestore adapter, Admin cert at import
config/authorization-checks.js   Inverted, unused in practice
```

Almost every screen is a Client Component, including pages that could be server-rendered. Business logic sits inside page files. There is no `lib/` data layer, no shared service model, no validation, no error boundary, and no loading or not-found files.

`jsconfig.json` maps `@/*` to the repo root. That is the import style to keep.

## Authentication

`auth.js` configures:

- Google provider (`AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`)
- Firestore adapter with a service account (`AUTH_FIREBASE_PROJECT_ID`, `AUTH_FIREBASE_CLIENT_EMAIL`, `AUTH_FIREBASE_PRIVATE_KEY`)
- Custom sign-in page `/auth/login`
- A session callback that returns the session unchanged
- `console.log(process.env.NEXTAUTH_URL)` at import

The client SDK also calls `getAuth()` in `config/firebaseconfig.js`, but nothing signs in with Firebase Auth. Storage is initialized and unused. There are two Firebase entry points and one real session system. Keep NextAuth as the only session source.

`AuthorizationCheck` redirects to `/auth/login` when a session **exists**. That is the reverse of a guard. `app/auth/login/actions.js` places `<AuthorizationCheck/>` at module scope inside a `"use server"` file. That creates a React element and discards it. It does not call the function, so it protects nothing. The production compile still succeeded.

No page checks capabilities. `/dashboard`, payments, and transactions are public. Profile does not redirect anonymous users. It renders an empty card.

The Auth.js Firestore adapter will create its own `users`, `accounts`, `sessions`, and `verification_tokens` collections when Google login succeeds. Those user documents hold adapter fields (`name`, `email`, `image`, `emailVerified`). They are not the product profile described in the brief.

## Data currently written

No `firestore.rules`, `storage.rules`, or `firestore.indexes.json` exist. Live rules in the Firebase console were not inspected. The app assumes the client may read and write.

### `services` — written by `/dashboard`

```
{
  title: string,
  cat: string,
  createdAt: Date    // client Date, not serverTimestamp
}
```

Missing: `providerId`, price, description, images, packages, status, rating.

### `transactions` — written by `/dashboard/procced-pay`

```
{
  ref: string,             // from the query string, or REF + Date.now()
  title: string,
  category: string,
  bank: "Access Bank",
  accountNumber: "1234567890",
  accountName: "Campus SkillHub",
  status: "verified",      // set in the browser
  createdAt: serverTimestamp()
}
```

There is no order, amount, payer, provider, or verification source.

### `payments` — seed script only

`scripts/populatePayments.js` can insert sample bank rows (First Bank, GTBank, Zenith Bank). The payment UI does not read this collection. It uses the hard-coded Access Bank account instead.

### Auth adapter collections

Created by `@auth/firebase-adapter` on successful Google sign-in. Do not repurpose `accounts` or `sessions`. Extend `users` with new optional fields and safe defaults.

### Homepage catalogue

`GET /api/services` returns Math Tutor, Web Developer, Catering, Fashion Designer, DJ, Barbers, Hairdressers. Those titles never enter Firestore unless someone types them into the dashboard form.

## Broken and misleading behavior

1. Homepage and dashboard are two catalogues. Booking a homepage card never creates a `services` document and never references a provider.
2. "Confirm Payment" writes `status: "verified"` with no server check. The success page then says the booking is confirmed.
3. `GET/POST /api/payment` stores payments in a module-level array. It is not used, not durable, and not authorized.
4. Bank details in the UI and the seed script are examples. They must not be treated as a live settlement account.
5. Email sign-up, Get Started, Learn more, legal links, and social icons do nothing.
6. About copy says the platform uses AI-driven skill matching. It does not.
7. Transactions dashboard shows every payer's bank details to anyone who can read the collection.
8. Service creation has no auth and no ownership. Any client that can reach Firestore can add or, if rules are open, overwrite data.
9. `/dashboard/procced-pay` is misspelled. It is linked from the payment page. Keep the path and add a correct alias later.
10. Fixed navbar covers the top of pages. Only some screens add a top margin.
11. Invalid or non-token Tailwind classes: `text-block`, `py-30`, `border-1`, `mb-170`, `mb:my-18`.
12. `app/providers.js` is empty. There is no SessionProvider, theme provider, or toast provider.
13. `next.config.mjs` uses `images.domains` for Google profile photos. Next.js 15 prefers `images.remotePatterns`.
14. `/pra/practice` evaluates calculator input with `Function()`. It is a leftover page, not a product feature.
15. Git metadata is committed as normal files: `HEAD`, `index`, `objects/`, `refs/`, `logs/`, `info/`, `COMMIT_EDITMSG`, `FETCH_HEAD`. `git ls-files` lists 231 paths. Most of them are object store copies from an earlier recovery ("Restore local changes after repo corruption"). The real repository metadata is in `.git/`.

## Security

| Issue | Where | Severity |
| --- | --- | --- |
| Client decides that a payment is verified | `app/dashboard/procced-pay/page.js` | Critical |
| No server authorization on API routes | `app/api/payment/route.js`, `app/api/services/route.js` | High |
| No Firestore or Storage rules in source control | repo root | High |
| All transactions readable in the client | `app/dashboard/transactions/page.js` | High |
| Service writes are anonymous and unowned | `app/dashboard/page.js` | High |
| Admin SDK initialized at import with empty credentials | `auth.js` | High for deploy |
| `console.log(process.env.NEXTAUTH_URL)` | `auth.js` | Low |
| Firebase web config committed | `config/firebaseconfig.js` | Expected for a web API key, but it pins one project and skips env separation |
| No `AUTH_SECRET` documented | NextAuth v5 requirement | High for login |
| Role promotion | Not implemented | Must be server-only when roles are added |
| Practice page dynamic evaluation | `app/pra/practice/page.js` | Low, isolated |

Firebase web API keys are public identifiers. They are not a substitute for security rules. The Admin private key is correctly read from the environment and is not in git. `.gitignore` ignores `.env.local` only. There is no `.env.example`.

## Dependencies

Declared and used:

- `next`, `react`, `react-dom`
- `next-auth`, `@auth/firebase-adapter`, `firebase`, `firebase-admin`
- `@mui/material`, `@emotion/react`, `@emotion/styled` (login fields, profile logout)
- `react-icons`
- `framer-motion` is imported by four files. It is installed because `motion` depends on it. The direct dependency to keep explicit is `framer-motion`. `motion` itself is unused.
- `tailwindcss`, `@tailwindcss/postcss`

Declared and unused in source:

- `axios`
- `formik`
- `yup`
- `react-hook-form`
- `@hookform/resolvers`

Do not add libraries for search, forms, or toasts until a phase needs them. The repo already has React state, MUI, and Framer Motion.

No ESLint config exists. `npx next lint` exits into an interactive setup prompt and does not lint the project. `next lint` is deprecated in Next.js 16.

## UI and assets

The identity is indigo and purple on white and gray surfaces, with Geist loaded in the root layout and then mostly overridden by default Tailwind type. Motion is used on the homepage, about page, payment confirmation, and transactions table. Reduced motion is not respected. The homepage is one hero plus a card grid. It does not yet carry the editorial mix described in the brief.

Public images used by the services page: `student.jpg`, `tech.jpg`, `catering.jpg`, `dj.jpeg`, `fashion-designer.webp`, `hairdressers.jpg`, `barber.webp`. Also present and unused by routes: `campusskill.png`, `iphone-blue.jpg`, `iphone 2.webp` (space in the filename), and the create-next-app SVGs. The homepage hero loads a remote Unsplash URL in CSS.

Dark mode is not implemented. `globals.css` is only `@import "tailwindcss";`.

## Build and environment

`npm install` has been run. `node_modules` is present.

`npx next build` result on 2026-11-26:

- Compiled successfully in 17.3s.
- Failed while collecting page data for `/dashboard/profile` and the NextAuth route.
- Error: `Service account object must contain a string "project_id" property.`

Cause: `cert()` in `auth.js` runs at import time, and the Admin environment variables are unset. No `.env`, `.env.local`, or `.env.example` exists.

Required variables before login or a production build can succeed:

```
AUTH_SECRET
AUTH_GOOGLE_ID
AUTH_GOOGLE_SECRET
AUTH_FIREBASE_PROJECT_ID
AUTH_FIREBASE_CLIENT_EMAIL
AUTH_FIREBASE_PRIVATE_KEY
AUTH_URL
```

`AUTH_TRUST_HOST` may be needed on the host platform. Client Firebase config can stay public, but moving it to `NEXT_PUBLIC_FIREBASE_*` lets staging and production use different projects.

Later phases need these only when those integrations are turned on. Missing values must produce a labelled unavailable state, not a fake success.

```
PAYSTACK_SECRET_KEY
NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY
PAYSTACK_WEBHOOK_SECRET
LIVEKIT_API_KEY
LIVEKIT_API_SECRET
LIVEKIT_URL
SPACEXAI_API_KEY
SPACEXAI_BASE_URL
NEXT_PUBLIC_VAPID_KEY
FIREBASE_VAPID_KEY
```

AI calls, when phase 8 starts, should go through a server route on SpaceXAI. Keys stay on the server.

## Gap against the 2.0 brief

| Module | In the repo |
| --- | --- |
| Marketplace discovery | Partial, hard-coded |
| Multi-vendor storefront | No |
| One account, many capabilities | No |
| Student social network | No |
| Public professional profile | No |
| Recruiter portal, jobs, applications | No |
| Messaging | No |
| Voice and video | No |
| AI assistant | No |
| Personal, provider, recruiter dashboards | One shared service form only |
| Super admin | No |
| Notifications | No |
| Orders, verified payments, earnings, refunds | No |
| Theme controlled by admin | No |
| Security rules and audit log | No |

## Proposed target architecture

This is the plan. It is not implemented.

```
app/
  (marketing)/            existing homepage, about, services gallery
  auth/login/             keep
  dashboard/              keep current URLs; shell gains capability nav
  onboarding/
  u/[username]/
  providers/[providerId]/
  jobs/  jobs/[jobId]/
  feed/
  messages/  messages/[conversationId]/
  calls/[callId]/
  notifications/
  recruiter/
  admin/
  api/
    auth/[...nextauth]/   keep
    services/             change to Firestore-backed, keep the path
    payment/              stop pretending this verifies money
    orders/
    payments/paystack/webhook/
    livekit/token/
    ai/
lib/
  firebase/client.js
  firebase/admin.js
  auth/session.js
  auth/capabilities.js
  db/                     one module per collection
  validators/
components/
  layout/  ui/  marketplace/  social/  messages/  dashboard/
firestore.rules
storage.rules
firestore.indexes.json
docs/
```

Rules for the move:

- JavaScript and JSX only.
- Keep every current route responding.
- Add `/dashboard/proceed-pay` as an alias. Do not break `/dashboard/procced-pay`.
- One NextAuth session. Capabilities live on `users/{id}`.
- Super-admin is not a client-writable field. Set it with the Admin SDK and record an audit log.
- Old documents stay valid. Readers apply defaults when new fields are missing.

### Capability model

```
student        default on registration
provider       user turns this on in onboarding or settings
recruiter      user turns this on, then completes a company profile
organisation   attached to a company the user administers
moderator      server-assigned
superAdmin     server-assigned only
```

A student can buy, sell, post, and apply with one account. Dashboard navigation shows sections for the capabilities that are on.

### Collection plan

Existing documents gain optional fields. New collections start empty.

| Collection | Change |
| --- | --- |
| `users` | Keep adapter fields. Add username, headline, bio, university, department, skills, interests, capabilities, verification, account status, photo, cover, completion, createdAt, lastActiveAt. Defaults for old docs |
| `services` | Add providerId, description, priceNGN, packages, deliveryDays, images, status, rating aggregates, campus. Old `{title, cat, createdAt}` still renders |
| `orders` | New. Created before payment. Status starts at `pending_payment` |
| `transactions` | Stop client writes of `verified`. Add orderId, payerId, providerId, amountNGN, provider, reference, verifiedAt. Old rows stay historical and display as unverified legacy |
| `payments` | Retire sample bank accounts. Do not use this collection as proof of payment |
| `posts`, `comments`, `likes`, `follows`, `bookmarks` | New. Likes and follows use deterministic ids (`${uid}_${targetId}`) so duplicates cannot be inserted twice |
| `conversations`, `messages` | New. Messages are a subcollection, paginated |
| `calls` | New. LiveKit room name stored server-side. Tokens minted per participant |
| `notifications` | New. Per user |
| `companies`, `jobs`, `applications`, `shortlists`, `interviews` | New |
| `reviews`, `categories`, `reports` | New. Seed categories from the current seven names |
| `platformSettings/public` | Theme, name, hero, banners. Public-read, admin-write |
| `auditLogs` | Admin SDK writes only |

Prices are integers in kobo or a clearly documented naira number. Pick kobo in phase 10 and convert at the Paystack boundary.

### Authorization

- Every server action and route calls `auth()` and checks the capability for that action.
- Firestore rules mirror the same ownership checks for client reads of public data and the user's own private docs.
- Clients do not write payment status, capabilities.superAdmin, earnings, or other users' documents.
- Profile email and phone are private. Public profile pages expose username, headline, portfolio, and services only.

### Payment target

Paystack is the provider for Nigerian naira.

1. Create an order on the server.
2. Initialize a Paystack transaction with a unique reference.
3. Verify on the redirect with the secret key.
4. Accept the signed webhook as the source of truth.
5. Credit provider earnings only after verification and the order completion rule.
6. If Paystack keys are absent, show a sandbox mode that cannot display "Payment Successful".

The current confirm button stays in place until this flow replaces it. Until then it must not be labelled as a completed payment. That copy change belongs to phase 10, or to a small honesty fix at the start of phase 4 if payment UI is touched earlier.

### Calling target

LiveKit. The browser receives a short-lived token from `POST /api/livekit/token` after the server checks room membership. Secrets never ship to the client. If LiveKit is not configured, the call screen explains that calling is unavailable. It does not simulate a connected call.

### AI target

One route, `POST /api/ai`, with a purpose field (`profile`, `service`, `career`, `recruiter`, `social`, `support`, `search`). The server loads only data the signed-in user is allowed to see, validates the prompt, rate-limits, and returns a recoverable error when the provider is down. The rest of the app works without that key. Recommendations that name a service, price, or person must come from Firestore query results, not from the model.

## Implementation plan

Each phase is independently testable. Do not start a phase by generating the entire module at once.

### Phase 2 — Architecture foundation

- Add `.env.example` and stop logging `AUTH_URL`.
- Split Firebase client and Admin init. Admin init must not throw at import when env is missing. Pages that need it should fail with a clear message.
- Add `lib/auth` and `lib/db` skeletons.
- Document the field defaults in `docs/DATA-MODEL.md`.
- Add ESLint with the Next.js config so `npm run lint` is non-interactive.
- Leave the committed `objects/` tree alone until you explicitly approve deleting those tracked files.

Exit test: `next build` completes when Admin env is present, and fails with a readable error when it is not. Existing pages still render.

### Phase 3 — Design system and homepage

- Tokens for indigo, purple, surfaces, type, radius, and shadow in `globals.css`.
- Light and dark themes driven by a `data-theme` attribute and, later, `platformSettings`.
- Shared button, input, card, skeleton, empty state, and modal.
- Navbar that knows the session, offsets page content, and replaces dead controls.
- Homepage sections fed by real services when any exist, with the current API list only as an empty-state fallback that is labelled as sample data.
- Respect `prefers-reduced-motion`.

Exit test: homepage, about, and services gallery in both themes at desktop and mobile widths. No new dead buttons.

### Phase 4 — Users and providers

- Extend `users` after Google sign-in. Onboarding for name, username, campus, skills, interests.
- Provider capability toggle. Server-checked.
- Service create, edit, pause, and delete for the owner only. `providerId` required on new services.
- Public storefront.
- Customer area on `/dashboard`: saved services and profile settings.
- Provider area on the same shell: services, orders placeholder, store settings.
- Keep `/dashboard` as the signed-in home.

Exit test: two accounts cannot edit each other's services. Old `{title, cat}` documents still list. Anonymous users cannot open the dashboard.

### Phase 5 — Social

- Posts, comments, likes, follows, bookmarks, hashtags.
- Cursor pagination.
- Own-post edit and delete.
- Report action writes a `reports` document.

Exit test: a like survives reload and cannot be duplicated. The feed does not read the whole collection.

### Phase 6 — Recruitment

- Company profile, jobs, applications, shortlists, interview records.
- Candidate search over public profile fields only.
- Application status changes notify the student.

Exit test: a student cannot read another student's applications. A recruiter cannot read private contact fields.

### Phase 7 — Communication

- Conversations and paginated messages with one listener per open thread, cleaned up on unmount.
- In-app notifications.
- LiveKit token route, incoming call UI, and a real room when credentials exist.
- Unavailable state when they do not.
- FCM permission asked from the notification settings screen, not on first visit.

Exit test: two browsers exchange a message. A call page does not claim to be connected without a LiveKit room.

### Phase 8 — AI

- `POST /api/ai` on SpaceXAI.
- Profile, service, post, and career helpers that the user can dismiss.
- Marketplace and recruiter answers grounded in authorized queries.

Exit test: with no API key, helpers show a disabled state and the rest of the app still works.

### Phase 9 — Super admin

- Server-assigned super admin.
- User suspend, verify, and capability review.
- Category manager, featuring, listing removal.
- Theme and homepage settings from `platformSettings`.
- Audit log for every admin write.

Exit test: a normal user who writes `superAdmin: true` in the browser is denied by rules and by the API.

### Phase 10 — Payments and rules

- Orders, Paystack initialize, verify, and webhook.
- Commission and earnings that move only after verification.
- Refund records.
- Commit `firestore.rules` and `storage.rules`.
- Legacy transactions labelled as unverified.
- Remove or lock the in-memory `/api/payment` store.

Exit test: a crafted client write cannot set `verified`. Webhook signature failures are rejected.

### Phase 11 — Regression

- Auth, both capabilities, marketplace, social, recruiter, messages, calling unavailable-state, notifications, sandbox and live payment, admin denial, and the original routes.
- Production build and lint.
- Mobile pass on the homepage, dashboard, messages, and a service page.

## Files inspected

Application source:

- `package.json`, `package-lock.json`, `next.config.mjs`, `jsconfig.json`, `postcss.config.mjs`, `.gitignore`, `README.md`
- `auth.js`
- `config/firebaseconfig.js`, `config/authorization-checks.js`
- `app/layout.js`, `app/page.js`, `app/globals.css`, `app/providers.js`
- `app/auth/login/page.js`, `app/auth/login/actions.js`
- `app/api/auth/[...nextauth]/route.js`, `app/api/services/route.js`, `app/api/payment/route.js`
- `app/dashboard/page.js`, `about/page.js`, `services/page.js`, `payment/page.js`, `procced-pay/page.js`, `payment-success/page.js`, `payment-success/paymentSuccessClient.js`, `profile/page.js`, `transactions/page.js`
- `app/pra/practice/page.js`
- `components/Navbar.js`, `components/Footer.js`
- `scripts/populatePayments.js`
- `public/` image set

Not present: middleware, ESLint config, Firestore rules, Storage rules, tests, `.env.example`.

## Unfinished before any rewrite

- Phase 2 has not started.
- Live Firestore rules and existing production documents were not readable from this workspace. Field defaults must be confirmed against a console export before the first migration write.
- Google OAuth and the Firebase service account still have to be placed in `.env.local` by you. This audit does not invent those values.
