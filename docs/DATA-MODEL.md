# Campus SkillHub data model

Status: proposed application model. No Firestore documents or rules were changed as part of this design.

## Compatibility and identity

- Auth.js remains the only application session system. Its Firestore adapter owns the `users`, `accounts`, `sessions`, and `verificationTokens` collections. Do not rename or repurpose those collections.
- The Auth.js user document ID (`id`) is the stable application identity. Do not assume it is a Firebase Authentication UID; this app signs in through Auth.js and does not currently use Firebase Auth for sign-in.
- Product profile fields extend the Auth.js `users/{id}` document. Keep adapter fields (`name`, `email`, `image`, `emailVerified`) intact. Public profile views must omit private contact fields.
- Dates written by new server features use Firestore timestamps. Legacy `Date` values remain readable.
- New application collections start empty. A collection listed below is a design, not evidence that it exists in the live Firebase project.
- Social uploads are written by an authenticated server route to `social/{userId}/{uuid}.{ext}` in the configured Firebase Storage bucket. The user ID, MIME type, file signature, and size are checked server-side. Firestore stores the object path for owner cleanup; public serializers expose only the public download URL and safe media fields.

## Existing records and reader defaults

| Collection | Existing shape found in source | Safe read behavior | Planned extension |
| --- | --- | --- | --- |
| `users` | Auth.js adapter fields: `name`, `email`, `image`, `emailVerified` | `withUserDefaults()` supplies empty profile values, arrays, default capabilities, and active/unverified states | `username`, `headline`, `bio`, `university`, `department`, `skills`, `interests`, `coverImage`, `education`, `experience`, `projects`, `certificates`, `socialLinks`, `availability`, `profileCompletion`, `followersCount`, `followingCount`, `createdAt`, `lastActiveAt` |
| `services` | `{ title, cat, createdAt }` from the provider form; records have no guaranteed owner or price | `withServiceDefaults()` preserves title/category and supplies nullable or empty values for new fields | `providerId`, `description`, integer `priceNGN`, `packages`, `deliveryDays`, `images`, `status`, `campus`, `ratingAverage`, `ratingCount`, `updatedAt` |
| `transactions` | Client flow writes reference, title/category, sample bank details, `status: "verified"`, and `createdAt` | `withTransactionDefaults()` maps browser-asserted `verified` records without Paystack provenance to `legacy_unverified` | `orderId`, `payerId`, `providerId`, `amountKobo`, `provider`, `reference`, `verificationSource`, `verifiedAt`, `updatedAt` |
| `payments` | Seed script can write sample bank account rows; no verified settlement data | Treat as legacy sample data, never as proof of payment | Retire from payment decisions; Paystack becomes the payment provider when configured |

Provider package rows use `{ name, priceNGN, deliveryDays, description }`, with `name` set to `Basic`, `Standard`, or `Premium`. A service's `priceNGN` and `deliveryDays` are the lowest package values for catalogue display; checkout must use the selected package snapshot.

The current homepage catalogue is returned as hard-coded API data and is not a Firestore collection. It must not be treated as real listings or imported automatically.

## Capability model

`users/{id}.capabilities` is a map with these booleans:

```js
{
  student: true,
  provider: false,
  recruiter: false,
  organisation: false,
  moderator: false,
  superAdmin: false
}
```

- Existing users without the map receive student defaults through `withUserDefaults()`.
- Provider and recruiter capabilities may be requested by the signed-in user through a server-checked flow.
- Organisation membership, moderator, and super-admin capabilities are server-assigned. A browser update is never sufficient authorization.
- A capability check must use a server-loaded user record or trusted session state. Normalized client input is not authorization.

`usernames/{lowercaseUsername}` maps a reserved public username to `{ userId, createdAt }`. Profile updates reserve a new username and release the old one in a Firestore transaction. Existing users without usernames do not get an index entry until they choose one.

## Target collections

All new private records carry explicit owner/member identifiers, `createdAt`, and `updatedAt` where they change over time. Public and private fields should be split when access differs.

| Collection/path | Proposed purpose and key fields |
| --- | --- |
| `usernames/{username}` | Unique lowercase public username mapped to `userId`; written transactionally with the owner profile |
| `orders/{orderId}` | `customerId`, `providerId`, `serviceId`, selected package snapshot, `amountKobo`, `currency: "NGN"`, status (`pending_payment`, `paid`, `in_progress`, `completed`, `cancelled`, `refunded`), timestamps |
| `posts/{postId}` | `authorId`, safe public author snapshot, type, text, optional project metadata/original post reference, up to four validated media references, hashtags, mentioned usernames, visibility, interaction counts, timestamps |
| `comments/{commentId}` | `postId`, `authorId`, optional one-level `parentCommentId`, text, timestamps; paginate by `createdAt` |
| `likes/{uid_postId}` | `userId`, `postId`, timestamp; deterministic document ID prevents duplicate likes |
| `follows/{uid_targetId}` | `followerId`, `followingId`, timestamp; deterministic document ID prevents duplicate follows |
| `bookmarks/{uid_postId}` | `userId`, `postId`, timestamp |
| `reports/{reportId}` | `reporterId`, target type/ID, reason, status, timestamps; social submissions use a deterministic per-user/per-target ID to avoid duplicate reports |
| `companies/{sha256(ownerId)}` | One recruiter-owned company profile keyed by a stable owner hash; `ownerIds`, name, public description, website, logo URL, campus, verification status, timestamps |
| `jobs/{jobId}` | `companyId`, `ownerId`, title, type (`job`, `internship`, `freelance`), description, skill requirements, campus/location, status (`open`, `paused`, `closed`), timestamps |
| `applications/{sha256(studentId:jobId)}` | `jobId`, `studentId`, safe applicant profile snapshot, proposal, status (`submitted`, `under_review`, `shortlisted`, `interview_scheduled`, `accepted`, `rejected`, `withdrawn`), timestamps; private to the applicant and authorized recruiter |
| `shortlists/{sha256(recruiterId:studentId)}` | `recruiterId`, optional `companyId`, `studentId`, private notes, timestamps; one recruiter shortlist record per student |
| `interviews/{interviewId}` | `jobId`, `applicationId`, participant IDs, future schedule, meeting type/status, optional call ID |
| `conversations/{conversationId}` | participant IDs and safe participant snapshots, conversation type, last-message summary, per-user unread/read/archive state, timestamps |
| `conversations/{conversationId}/messages/{messageId}` | `senderId`, text, optional safe attachment metadata, optional reply snapshot, `readBy` IDs, timestamps; query older messages with cursors. Attachment downloads are served by an authenticated participant-only route. |
| `conversations/{conversationId}/typing/{userId}` | short-lived typing state and `updatedAt`; clients treat records older than eight seconds as inactive |
| `calls/{callId}` | participant IDs, authorized room metadata, call type/status/times; LiveKit secrets and participant tokens are never stored here |
| `notifications/{notificationId}` | `recipientId`, type, safe message and internal href, read state, timestamps |
| `blocks/{blockerId_blockedId}` | directed user block; checked before direct conversations, messages, and calls |
| `reports/{reportId}` | existing social reports plus conversation reports with reporter, target type/ID, reason, status, timestamps |
| `aiUsage/{sha256(userId)}` | per-user hourly assistant request window and count; contains no prompt or model response content |
| `reviews/{reviewId}` | `authorId`, `providerId`, `serviceId` or `orderId`, rating, text, moderation state, timestamps |
| `categories/{categoryId}` | name, slug, display order, active state; initial labels can be based on current catalogue categories after review |
| `reports/{reportId}` | reporter ID, target type/ID, reason, status, timestamps |
| `platformSettings/public` | public brand/theme and homepage settings; admin-only writes |
| `auditLogs/{logId}` | actor ID, action, target, safe metadata, timestamp; Admin SDK writes only |

`lib/db/collections.js` centralizes the collection names. Message records are a subcollection of a conversation; they should not be queried as one unbounded top-level collection.

## Money and payment transition

- Service prices are whole naira values (`priceNGN`) for display and entry.
- Order and transaction totals use integer kobo (`amountKobo`) to avoid floating-point payment amounts. Convert to the Paystack boundary explicitly.
- Only a verified server-side Paystack response or validated webhook may set a payment to paid/verified. Browser input never sets payment status.
- Preserve old transaction documents. The current defaults classify unsupported historical `verified` values as `legacy_unverified`; no automatic status rewrite is planned.

## Migration sequence

1. Do not bulk rewrite existing documents. Live Firestore rules and data were not available for inspection during the audit.
2. Read old documents through `withUserDefaults`, `withServiceDefaults`, and `withTransactionDefaults`; new fields stay optional while features roll out.
3. New service writes require authenticated ownership and `providerId`; old services without an owner remain legacy records until an explicit review assigns ownership.
4. Keep Auth.js adapter-owned fields and collection names stable. Add product profile fields to the existing user document after the server-side profile flow exists.
5. Reserve public usernames in `usernames/{username}` transactionally when a user saves a username. Do not backfill names from existing user documents without a collision review.
6. Create new collections only when the owning feature is implemented. Add indexes alongside the concrete queries that need them.
7. When payment processing is implemented, retain legacy transaction rows and display them as unverified history. Never infer a successful payment from a legacy status string.
8. Write a reviewed, idempotent migration only after a Firestore export confirms the live legacy shapes and security rules.
9. Social content is additive: new post documents start with public visibility and zeroed counters; old posts without a visibility field are excluded from public feeds. Like, follow, bookmark, comment, and repost actions use server-verified identities and deterministic IDs where duplicates must be prevented. No existing records are backfilled.
10. Deploy the reviewed declarations in `firestore.indexes.json` before enabling social queries in a live Firebase project. Configure the same Firebase Storage bucket in `AUTH_FIREBASE_STORAGE_BUCKET` before enabling uploads. Neither action deploys automatically from this repository.

## Authorization boundaries to implement with feature routes

- Every server action and API route authenticates the Auth.js session and loads the acting user's current capabilities from trusted server state.
- Users can update only their allowed profile fields and owned services/posts. The `providerId`, author, sender, payer, and applicant IDs come from the server session, not request JSON.
- Recruiters may access applications only for jobs owned by their company. Students may read and update only their own application records within allowed status transitions.
- Messages, calls, uploads, reports, and notifications require participant or recipient ownership checks. Message uploads are restricted to the conversation and owner path, validated by file signature, and limited to images or PDFs.
- Firestore and Storage rules mirror these boundaries for client SDK access. Admin SDK operations remain server-only and are auditable.
- No client can grant `organisation`, `moderator`, or `superAdmin`, set payment verification, or write audit logs.
- AI requests require a signed-in actor. Recruiter-only prompts use public candidate fields, and suggestions for marketplace listings or jobs are accompanied by bounded Firestore source records. The hourly request counter stores no prompt text.
