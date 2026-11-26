# CAMPUS SKILLHUB 2.0 — COMPLETE PLATFORM TRANSFORMATION

## ROLE

Act as a senior full-stack software architect, product designer, UI/UX engineer, Firebase specialist, security engineer and AI application developer.

Your task is to transform my existing Campus SkillHub application into a professional, scalable, multi-vendor student talent marketplace, professional networking platform and campus recruitment ecosystem.

This is an existing application, NOT a new project.

You must inspect the entire repository before making changes.

Do not immediately start generating components. First understand the existing architecture, authentication, database structure, routes, components, API endpoints, styles and business logic.

## 1. EXISTING TECHNOLOGY STACK

Preserve the existing technology stack wherever possible.

- Next.js 15.5.4
- React 19
- JavaScript (NOT TypeScript)
- Next.js App Router
- Firebase Authentication
- Cloud Firestore
- Firebase Storage
- NextAuth/Auth.js where already used
- Tailwind CSS
- Material UI where already used
- Framer Motion
- React Icons
- Existing API routes and server actions

Do not migrate the application to TypeScript.

Do not replace Firebase with Supabase or another database.

Do not replace the existing authentication system without a demonstrated technical necessity.

Do not introduce unnecessary libraries or dependencies.

Before installing anything, inspect package.json and check whether the functionality can be implemented with existing dependencies.

## 2. CRITICAL EXISTING PROJECT PRESERVATION

The application already has:

- User registration and login.
- Google authentication.
- Provider dashboard.
- Service creation.
- Service categories.
- Homepage marketplace.
- Payment information page.
- Payment confirmation page.
- Transaction dashboard.
- Payment success page.
- Firebase database integration.

Preserve and improve these existing features.

Do not delete working routes or functionality.

Do not create duplicate dashboards or duplicate authentication systems.

Do not rename existing routes without updating every reference.

Maintain backward compatibility with existing Firestore documents.

Where old documents do not contain new fields, implement safe defaults and migration logic.

Before changing a database schema, document the old and new structures.

## 3. PLATFORM ARCHITECTURE

Transform Campus SkillHub into an interconnected platform with these main modules:

1. Marketplace
2. Student Social Network
3. Professional Profiles
4. Multi-vendor Provider System
5. Recruiter Portal
6. Job and Internship Marketplace
7. Real-time Messaging
8. Voice and Video Calling
9. AI Assistant
10. Personal User Dashboard
11. Provider Dashboard
12. Recruiter Dashboard
13. Super Admin Dashboard
14. Notification Centre
15. Analytics and Reporting
16. Payment and Order Management

All modules must share the same authentication and user identity system.

## 4. MULTI-ROLE USER SYSTEM

Every registered user must have an independent account and personal dashboard.

A user should not need separate accounts to become a customer, provider, creator or job seeker.

Implement flexible account capabilities:

- Student/customer
- Service provider
- Recruiter
- Organisation
- Moderator
- Super administrator

A user may have multiple capabilities.

For example, a student can purchase services, sell services, publish posts, apply for jobs and communicate with recruiters using one account.

Create a central user profile containing:

- UID
- Full name
- Email
- Username
- Profile picture
- Cover image
- Biography
- University
- Department
- Skills
- Interests
- Account capabilities
- Verification status
- Account status
- Created date
- Last active date

Implement a safe onboarding process.

After registration, guide users through completing their profiles and selecting their interests.

Allow users to activate provider or recruiter capabilities without creating a second account.

IMPORTANT:
Role changes must be authorized on the server.
Never allow a normal user to promote themselves to administrator by editing Firestore documents from the browser.

## 5. MULTI-VENDOR MARKETPLACE

Upgrade the existing service marketplace into a proper multi-vendor platform.

Every provider should have an independent storefront.

Provider capabilities:

- Create multiple services.
- Edit and delete their own services.
- Upload service images and videos.
- Create service descriptions.
- Set prices in NGN.
- Create multiple service packages.
- Set delivery times.
- Set availability.
- Receive orders.
- Accept or reject bookings.
- Manage order progress.
- Communicate with customers.
- Receive customer reviews.
- Track earnings.
- View sales analytics.
- Manage discounts.
- Pause and activate services.
- View favourite counts.

Marketplace capabilities:

- Advanced service search.
- Category filtering.
- Campus filtering.
- Price filtering.
- Rating filtering.
- Provider filtering.
- Featured services.
- Trending services.
- Recommended providers.
- Recently viewed services.
- Saved services.
- Comparison functionality.
- Verified provider badges.
- Customer reviews.
- Service reporting.

Preserve existing categories and allow administrators to manage categories dynamically.

Every service must contain a providerId.

Never allow providers to edit another provider's services.

## 6. STUDENT SOCIAL NETWORK

Build a professional social feed.

Every student should have the ability to showcase their work.

Post types:

- Text posts
- Image posts
- Video posts
- Project showcases
- Portfolio updates
- Certificates
- Technical articles
- Professional achievements
- Service advertisements

Social features:

- Like and unlike.
- Comment and reply.
- Repost.
- Share.
- Bookmark.
- Follow and unfollow.
- Mention users.
- Hashtags.
- Trending topics.
- Search posts.
- Report posts.
- Edit own posts.
- Delete own posts.

All interactions must persist in Firestore.

Prevent duplicate likes and duplicate follows.

Use pagination or cursor-based loading.

Do not load the entire social feed into memory.

Create engaging feed cards with images, author information, timestamps, interaction controls and smooth Framer Motion animations.

## 7. PROFESSIONAL STUDENT PROFILES

Every student must have a public professional profile.

Include:

- Profile picture.
- Cover image.
- Professional headline.
- About section.
- Education.
- Skills.
- Experience.
- Projects.
- Portfolio.
- Certificates.
- CV upload.
- Services.
- Social posts.
- Endorsements.
- Reviews.
- Availability.
- Contact options.

Allow users to share their profile using a unique public username URL.

Create profile completion indicators.

Create a professional portfolio page with visually attractive project cards.

## 8. RECRUITER PORTAL

Create a dedicated recruiter experience.

Recruiters can:

- Register as recruiters.
- Create company profiles.
- Publish jobs.
- Publish internships.
- Publish freelance opportunities.
- Edit and manage listings.
- Search student profiles.
- Filter candidates by skills.
- Filter by university and department.
- Filter by experience.
- Filter by availability.
- View portfolios and CVs.
- Save candidates.
- Create shortlists.
- Send connection requests.
- Message students.
- Schedule interviews.
- Invite students to voice/video interviews.
- Review applications.
- Update application statuses.

Application statuses:

- Submitted
- Under review
- Shortlisted
- Interview scheduled
- Accepted
- Rejected
- Withdrawn

Students should receive notifications when recruiters interact with their applications.

Recruiters must not access private student information without authorization.

## 9. REAL-TIME MESSAGING

Create a proper messaging system.

Features:

- One-to-one messaging.
- Group conversations.
- Real-time updates.
- Text messages.
- Image attachments.
- Document attachments.
- Message replies.
- Read receipts.
- Typing indicators.
- Online status.
- Unread message counts.
- Conversation search.
- Archive conversations.
- Block users.
- Report conversations.

Create a modern messaging interface with:

- Conversation sidebar.
- Search input.
- User avatars.
- Online indicators.
- Message bubbles.
- Attachment previews.
- Message timestamps.
- Responsive mobile layout.

Use Firestore real-time listeners responsibly.

Implement pagination for older messages.

Avoid creating a new Firestore listener on every render.

Clean up all subscriptions when components unmount.

## 10. VOICE AND VIDEO CALLING

Implement actual working audio and video communication.

Preferred technology: LiveKit.

Evaluate the available LiveKit SDKs and integrate them with the existing Next.js application.

Features:

- One-to-one voice calls.
- One-to-one video calls.
- Group calls.
- Incoming call notifications.
- Accept and reject.
- Microphone controls.
- Camera controls.
- Screen sharing.
- Call duration.
- Participant list.
- Call history.
- Connection quality indicators.
- End call functionality.
- Interview meeting rooms.

Create a professional call interface.

Use server-side authenticated token generation.

Never expose LiveKit API secrets in browser code.

Only authorized participants may join a private call.

Implement permissions and graceful handling when microphone or camera access is denied.

Provide fallback states when the calling service is unavailable.

Do not implement fake calling buttons or pretend that a call is connected.

## 11. AI INTEGRATION

Build a central AI assistant that is accessible throughout the application.

The assistant should understand the current user and the context of the feature being used.

AI capabilities:

A. AI Student Career Assistant
- Discover monetizable skills.
- Recommend learning paths.
- Suggest student opportunities.
- Recommend relevant projects.

B. AI Profile Assistant
- Improve professional biographies.
- Generate professional headlines.
- Improve project descriptions.
- Improve service descriptions.

C. AI Recruiter Assistant
- Search and match candidates based on authorized information.
- Summarize candidate profiles.
- Compare job requirements against candidate skills.
- Help write job descriptions.

D. AI Marketplace Assistant
- Recommend services.
- Understand natural language searches.
- Recommend relevant providers.
- Suggest complementary services.

E. AI Social Assistant
- Improve post writing.
- Generate captions.
- Suggest hashtags.
- Improve professional communication.

F. AI Customer Support
- Explain how to use the platform.
- Answer marketplace questions.
- Help users resolve common issues.

Requirements:

- Create a dedicated AI API endpoint.
- Keep model API keys on the server.
- Validate user input.
- Apply rate limits.
- Handle API failures.
- Do not expose private user records to unauthorized AI requests.
- Do not invent ratings, prices, qualifications or marketplace listings.
- Allow users to dismiss AI recommendations.

Do not make the entire application dependent on an AI API being available.

## 12. PERSONAL DASHBOARDS

Every user must have a personalized dashboard.

Create a shared dashboard shell with navigation that changes according to the user's capabilities.

Customer dashboard:
- My bookings
- Saved services
- Messages
- Payment history
- Reviews
- Notifications
- Profile settings

Provider dashboard:
- Overview
- My services
- Orders
- Earnings
- Reviews
- Customers
- Messages
- Analytics
- Availability
- Store settings

Recruiter dashboard:
- Overview
- Company profile
- Job listings
- Applications
- Candidate discovery
- Shortlists
- Interviews
- Messages
- Analytics

Students can access relevant sections from one account.

Do not force users into separate accounts for different activities.

## 13. SUPER ADMIN COMMAND CENTRE

Create a protected super administrator dashboard.

Only authorized super administrators can access it.

Features:

Platform overview:
- Total users.
- Active users.
- Total providers.
- Total recruiters.
- Total services.
- Total orders.
- Total applications.
- Total transactions.
- Reported content.
- Platform activity.

User management:
- Search users.
- View profiles.
- Suspend accounts.
- Reactivate accounts.
- Verify accounts.
- Review reports.
- Manage account permissions.

Marketplace management:
- Manage categories.
- Feature services.
- Remove inappropriate listings.
- Review provider activity.
- Monitor orders.

Recruiter management:
- Review organizations.
- Manage recruiter verification.
- Moderate job listings.

Platform customization:
- Primary color.
- Secondary color.
- Accent color.
- Light theme.
- Dark theme.
- Logo.
- Platform name.
- Hero content.
- Homepage sections.
- Featured categories.
- Announcement banners.

System management:
- Platform configuration.
- Audit logs.
- Notification management.
- Content moderation.
- Transaction monitoring.
- System health indicators.

All sensitive operations must be authorized and logged.

Theme customization must update the application consistently without requiring manual edits to individual components.

## 14. NOTIFICATION SYSTEM

Implement persistent in-app notifications.

Notification types:

- New follower.
- New like.
- New comment.
- New message.
- New booking.
- Order update.
- Payment update.
- Job application update.
- Recruiter invitation.
- Interview invitation.
- Incoming call.
- Platform announcement.

Requirements:

- Notification dropdown.
- Full notifications page.
- Read/unread status.
- Mark all as read.
- Notification preferences.
- Unread count.
- Real-time updates.

Add web push notifications using Firebase Cloud Messaging where supported and configured.

Do not request notification permission immediately when the user visits the website. Ask when appropriate.

## 15. PAYMENT AND ORDER MANAGEMENT

Improve the existing payment system.

IMPORTANT:
The current application contains a payment confirmation flow and hardcoded example bank details.

Do not treat a client-side Firestore document creation as proof that payment has succeeded.

Implement a proper payment architecture.

- Order creation.
- Unique transaction references.
- Payment initiation.
- Payment verification.
- Payment status tracking.
- Provider earnings.
- Platform commission.
- Refund management.
- Transaction history.
- Customer receipts.

Evaluate an appropriate payment provider for Nigerian users, such as Paystack or Flutterwave.

Use server-side payment verification and signed webhooks.

Never store secret keys in client-side code.

Do not release provider earnings before verified payment and applicable order completion conditions.

Do not present simulated payments as real successful payments.

If payment credentials are unavailable, build a clearly labelled sandbox mode.

## 16. UI/UX REDESIGN

Preserve the existing Campus SkillHub visual identity, including the indigo/purple direction.

Do not replace the entire website with a generic SaaS template.

Create a premium, modern, responsive design inspired by:

- Linear: clean interfaces and dashboard quality.
- Vercel: typography and developer-focused presentation.
- Fiverr: marketplace discovery and service listings.
- LinkedIn: professional networking.
- Behance: visual portfolio discovery.
- Discord: messaging and communication experience.

Design requirements:

- Premium homepage.
- Large engaging hero section.
- Multiple visual background sections.
- High-quality imagery.
- Interactive service cards.
- Featured student profiles.
- Trending services.
- Popular campus skills.
- Student project showcases.
- Recruiter opportunities.
- AI recommendations.
- Testimonials based on real user data.
- Responsive navigation.
- Search experience.
- Professional dashboard layouts.
- Consistent typography.
- Proper spacing.
- Dark and light modes.

Use Framer Motion for:

- Section entrance animations.
- Staggered card animations.
- Hover interactions.
- Page transitions.
- Animated modals.
- Dropdown transitions.
- Interactive tabs.
- Loading states.
- Subtle background effects.

Motion must be smooth and purposeful.

Respect prefers-reduced-motion.

Avoid excessive animations that damage performance.

Do not create repetitive cards simply to make pages longer.

Use meaningful sections, real data and varied visual compositions.

## 17. FIRESTORE DATABASE ARCHITECTURE

Inspect the current database before introducing new collections.

Design and document a consistent data model.

Suggested collections:

users
services
orders
transactions
posts
comments
likes
follows
bookmarks
conversations
messages
calls
notifications
companies
jobs
applications
shortlists
interviews
reviews
categories
reports
platformSettings
auditLogs

Use stable document identifiers and references.

Every private document must have explicit ownership.

Use createdAt and updatedAt timestamps.

Use pagination.

Use Firestore indexes for frequent compound queries.

Avoid unbounded arrays in documents.

Use transactions or batched writes where appropriate.

Prevent duplicate likes, follows and applications.

Design queries around actual Firestore security rules.

## 18. SECURITY REQUIREMENTS

Security is mandatory.

Implement:

- Firebase Authentication checks.
- Server-side authorization.
- Role and capability checks.
- Firestore Security Rules.
- Storage Security Rules.
- User ownership validation.
- Input validation.
- File type and size validation.
- Rate limiting.
- Safe uploads.
- Protection against unauthorized account changes.
- Protection against unauthorized payment updates.
- Audit logging for administrative operations.
- Safe error responses.

Never trust a userId supplied by the browser without verifying it against the authenticated identity.

Never rely exclusively on hidden dashboard links or client-side role checks.

Every API route and server action must independently verify authorization.

Do not allow users to edit their own super-admin privileges.

Do not expose private email addresses, phone numbers or documents publicly.

## 19. PERFORMANCE AND SCALABILITY

Build for future growth.

Requirements:

- Reusable React components.
- Reusable data-access functions.
- Separation of UI and business logic.
- Lazy loading.
- Image optimization.
- Pagination.
- Debounced search.
- Firestore query optimization.
- Proper listener cleanup.
- Error boundaries.
- Loading skeletons.
- Empty states.
- Responsive layouts.
- Accessible forms.
- Proper caching.
- Minimal unnecessary dependencies.

Do not place all application logic inside one large page component.

Create modular components and reusable hooks.

Keep expensive operations out of render functions.

Avoid unnecessary client components.

Use Server Components where appropriate and Client Components for interactive features.

## 20. IMPLEMENTATION WORKFLOW

Do not attempt to implement everything in one massive code-generation operation.

Work in phases.

PHASE 1 — PROJECT AUDIT
- Inspect the complete repository.
- Understand the existing architecture.
- Identify broken routes.
- Identify duplicated code.
- Review Firebase initialization.
- Review authentication.
- Review Firestore structure.
- Review existing components.
- Review dependencies.
- Create a technical audit report.

PHASE 2 — ARCHITECTURE
- Design the improved folder structure.
- Design user roles and capabilities.
- Design the database schema.
- Design authorization.
- Design the dashboard architecture.
- Document migrations.

PHASE 3 — DESIGN SYSTEM
- Establish design tokens.
- Improve typography.
- Improve buttons and forms.
- Create reusable cards.
- Create responsive navigation.
- Implement theme management.
- Redesign the homepage.

PHASE 4 — USER AND PROVIDER SYSTEM
- Improve profiles.
- Implement multi-role accounts.
- Improve provider storefronts.
- Improve service management.
- Implement customer dashboards.
- Implement provider dashboards.

PHASE 5 — SOCIAL NETWORK
- Posts.
- Likes.
- Comments.
- Follows.
- Bookmarks.
- Project showcases.
- Feed discovery.

PHASE 6 — RECRUITMENT
- Company profiles.
- Job listings.
- Student search.
- Applications.
- Shortlists.
- Interview scheduling.

PHASE 7 — COMMUNICATION
- Messaging.
- Notifications.
- Voice calls.
- Video calls.
- Group communication.

PHASE 8 — AI
- AI assistant.
- Profile improvement.
- Smart discovery.
- Career recommendations.
- Recruiter assistance.

PHASE 9 — SUPER ADMIN
- User management.
- Marketplace moderation.
- Platform analytics.
- Theme customization.
- Audit logs.

PHASE 10 — PAYMENT AND SECURITY
- Verified payment processing.
- Orders.
- Provider earnings.
- Refunds.
- Firestore rules.
- Storage rules.
- Security tests.

PHASE 11 — TESTING
- Test authentication.
- Test every user capability.
- Test marketplace operations.
- Test social interactions.
- Test recruiter operations.
- Test messaging.
- Test calling.
- Test notifications.
- Test payments.
- Test admin access.
- Test mobile responsiveness.
- Test existing functionality.

## 21. AGENT EXECUTION RULES

These instructions are mandatory.

1. Work directly inside my existing repository.
2. Inspect files before modifying them.
3. Use JavaScript and JSX exclusively.
4. Preserve existing working functionality.
5. Never overwrite an existing file without understanding its purpose.
6. Never invent API endpoints or assume collections exist.
7. Never use fake data as production data.
8. Never implement fake AI functionality.
9. Never create buttons that do nothing.
10. Never expose API secrets.
11. Never silently swallow errors.
12. Never leave broken imports.
13. Never introduce unnecessary dependencies.
14. Never change the database without documenting the migration.
15. Never claim a feature works without testing it.
16. Keep existing routes working.
17. Make each implementation phase independently testable.
18. Run linting and production builds where available.
19. Fix errors before proceeding.
20. Document all required environment variables.
21. Provide a clear list of files created and modified.
22. Provide setup instructions for every external service.
23. Maintain a project progress document.
24. Keep a list of unfinished features and technical limitations.

When credentials, API keys or third-party accounts are required, create the integration structure and explain what I need to configure. Never fabricate credentials.

## 22. FINAL PRODUCT STANDARD

The final product must feel like a real technology startup, not a student demo.

It should be:

- Visually premium.
- Fully responsive.
- Interactive.
- Secure.
- Modular.
- Maintainable.
- Data-driven.
- AI-enabled.
- Multi-vendor.
- Community-focused.
- Recruiter-friendly.
- Ready for future scaling.

The homepage must communicate the platform's value immediately.

Every dashboard must have a meaningful purpose.

Every interaction must work.

Every user must have their own data and permissions.

The super administrator must have centralized platform control.

Do not stop after creating attractive UI mockups.

Build the real application functionality, integrate it with Firebase, test it and document what is required for deployment.

BEGIN WITH PHASE 1: FULL PROJECT AUDIT.

Do not start rewriting the application before presenting the audit and proposed implementation plan.