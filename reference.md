Think of combining the strongest ideas from:
- Fiverr – students publish skills, sell services, receive orders and build reputations.
- LinkedIn – student profiles, recruiters, connections, professional posts and opportunities.
- Behance – students showcase projects, talents and creative work.
- Discord – real-time conversations, communities and voice rooms.
- Upwork – job applications, proposals, contracts and client relationships.
The important part is that these shouldn't feel like five separate applications. They should work together as one cohesive ecosystem.

I'll give you a master prompt designed for an AI coding agent working on your existing Next.js project. It will preserve your existing authentication, Firebase setup and provider functionality while upgrading the architecture, features and UI/UX.
1. The new Campus SkillHub vision






















18














Campus SkillHub 2.0
A campus-powered talent economy, professional network and student services marketplace.

The central idea: Every student can become a service provider, creator, freelancer, job seeker, community member or customer using one account.

The platform should have these interconnected experiences:
Experience	What users can do
Marketplace	Discover and purchase student services
Talent feed	Publish skills, projects, photos and updates
Professional profiles	Build portfolios and receive endorsements
Recruiter hub	Discover, shortlist and contact students
Messaging	Private and group conversations
Voice/video	Make one-to-one and group calls
Opportunities	Publish jobs, internships and gigs
Personal dashboard	Manage each user's activities
Admin command centre	Control the entire ecosystem

2. Features the upgraded platform must have
A. Multi-vendor marketplace






















13











Every student should be able to switch between being a customer and a service provider without creating another account.

Provider features:
- Create multiple service listings.
- Upload images, videos and portfolio samples.
- Set prices in Nigerian naira.
- Offer Basic, Standard and Premium packages.
- Set delivery times and availability.
- Receive and manage orders.
- Accept, reject or negotiate bookings.
- Track revenue, pending payments and completed orders.
- Receive reviews, ratings and tips.
- Create discount offers.
- Pause or activate listings.
- View customer analytics.
Marketplace features:
- Advanced search and filters.
- Search by category, price, rating and campus.
- Featured providers.
- Trending services.
- Recommended providers.
- Recently viewed services.
- Save services to favourites.
- Compare providers.
- Verified seller badges.
- Reviews with photos.
- Report suspicious listings.
B. Student social network






















15











This is one of the biggest additions. Students should not only sell skills; they should be able to demonstrate their abilities.

Build a social feed where students can:
- Publish text posts.
- Upload project images and videos.
- Share completed work.
- Publish technical articles.
- Share certificates.
- Like and unlike posts.
- Comment and reply to comments.
- Repost and share posts.
- Bookmark posts.
- Follow other students.
- Mention users.
- Add hashtags.
- View trending topics.
- Report inappropriate content.
- Edit and delete their own posts.
Important: Likes, comments and follows must be persisted in Firestore. Do not implement fake counters that reset when the page reloads.
C. Recruiter and professional networking system






















15











Create a dedicated recruiter experience.

Recruiters should be able to:
- Register as a recruiter or organization.
- Create company profiles.
- Publish jobs, internships and freelance opportunities.
- Search student profiles.
- Filter candidates by skills, experience, campus and availability.
- View student portfolios.
- Save candidates to shortlists.
- Send connection requests.
- Message students.
- Invite students to interviews.
- Schedule voice/video interviews.
- Track applications.
- Change application status.
- Send interview invitations.
Students should have:
- Professional profiles.
- Profile pictures and cover images.
- About section.
- Education history.
- Skills and proficiency levels.
- Work experience.
- Projects and portfolios.
- Certificates.
- CV/resume upload.
- Availability status.
- Job application history.
- Recruiter messages.
- Profile views and analytics.
D. Real-time messaging, voice and video






















14











This should feel like a proper communication platform.

Messaging
- One-to-one conversations.
- Group conversations.
- Real-time messages.
- Text, image and document attachments.
- Message replies.
- Read receipts.
- Typing indicators.
- Online/offline indicators.
- Message search.
- Conversation archive.
- Block and report users.
Voice calling
- One-to-one voice calls.
- Incoming call screen.
- Accept/reject call.
- Mute/unmute microphone.
- Call duration.
- Call history.
- End call.
Video calling
- One-to-one video calls.
- Group video rooms.
- Camera on/off.
- Microphone controls.
- Screen sharing.
- Participant management.
- Call invitations.
- Interview rooms.
- Network connection indicators.
For this, I recommend evaluating LiveKit rather than trying to build a complete calling infrastructure from scratch. It provides real-time audio/video infrastructure and SDKs. WebRTC can also be implemented directly, but you'll need signaling, STUN/TURN infrastructure and connection management.
E. AI-powered Campus SkillHub








dribbble.com


Don't just put an AI chatbot on the homepage and call it AI-powered. Make AI useful throughout the platform.
AI feature	Function
AI Skill Assistant	Helps students discover skills they can monetize
Smart Recommendations	Matches customers with relevant providers
AI Profile Builder	Helps students create professional profiles
AI CV Assistant	Improves resumes and project descriptions
AI Job Matching	Matches students with relevant opportunities
AI Recruiter Assistant	Helps recruiters discover suitable candidates
AI Post Assistant	Helps students write professional posts
AI Service Description	Generates better service descriptions
AI Search	Understands natural-language searches
AI Support Assistant	Answers platform-related questions

Example:

A student types:

"I'm good at React, Next.js and building dashboards. I want to make money on campus."

The assistant could recommend:
- Frontend development services.
- Landing page development.
- Dashboard development.
- Website maintenance.
- Portfolio development.
It could then help the student publish their first service.

AI must use actual user-authorized platform data, not invent student qualifications, prices, ratings or available services.

3. UI/UX direction
I want the agent to preserve your original Campus SkillHub identity while making it look like a serious modern product.
Visual design references










Linear

Clean dashboard layouts, excellent spacing, refined dark interfaces and subtle motion.
Explore Linear












Vercel

Professional dashboards, typography, clear navigation and polished data visualization.
Explore Vercel












Fiverr

Service discovery, seller cards, pricing, reviews and marketplace interactions.
Explore Fiverr












Behance

Portfolio presentation, creative discovery and visual project cards.
Explore Behance


Recommended design system
- Primary identity: Indigo/purple.
- Dark mode and light mode.
- Dynamic theme settings controlled by super admin.
- Soft gradients and layered backgrounds.
- Large, beautiful hero sections.
- High-quality service thumbnails.
- Interactive cards.
- Framer Motion transitions.
- Animated page entrances.
- Skeleton loading states.
- Responsive navigation.
- Mobile bottom navigation.
- Notification dropdowns.
- Smooth page transitions.
- Toast notifications.
- Accessible dialogs and forms.
Do not turn every section into a glassmorphism card. Use different backgrounds, image sections, editorial layouts, grids and contrasting surfaces to create visual depth.
https://chatgpt.com/s/i_6b080d0cfb3081919b5d979e6ea4a803
https://chatgpt.com/s/i_6b080d0b76e0819181af423533b4853b