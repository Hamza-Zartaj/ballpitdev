# Ballpitt Architecture

## System Overview

Ballpitt is an AI-powered sales chat SaaS built with the Next.js App Router, React, Firebase-backed data services, and server-side integrations for AI, billing, email, and Google Sheets export.

The application has two major interaction paths: authenticated users manage their account, persona, billing, profile, and chats; public guests can enter an instant chat associated with a host and interact with the host's AI sales assistant when the host has eligible subscription state.

## High-Level Architecture

```mermaid
flowchart TD
    User[Authenticated User] --> App[Next.js App Router]
    Guest[Public Guest] --> App

    App --> ClientUI[React Client UI]
    App --> APIRoutes[Next.js Server/API Routes]

    ClientUI --> FirebaseClient[Firebase Browser SDK]
    FirebaseClient --> FirebaseAuth[Firebase Authentication]
    FirebaseClient --> FirestoreClient[Firestore]
    FirebaseClient --> RTDB[Realtime Database]
    FirebaseClient --> Storage[Firebase Storage]

    APIRoutes --> ServerAuth[serverAuth.js]
    ServerAuth --> AdminAuth[Firebase Admin Auth]
    APIRoutes --> AdminDb[Firebase Admin Firestore]
    APIRoutes --> Gemini[Gemini / Google GenAI]
    APIRoutes --> Stripe[Stripe]
    APIRoutes --> Resend[Resend]
    APIRoutes --> Sheets[Google Sheets API]
```

The browser-facing application uses Firebase client SDKs for public-safe auth, data, realtime message, and storage interactions. Privileged operations use Next.js route handlers, Firebase Admin, and server-only integration clients.

## Frontend Architecture

The frontend is organized under `app/` using the Next.js App Router. React components power the landing page, authenticated dashboard, chat surfaces, guest chat pages, persona configuration, billing, profile, and settings views.

Tailwind CSS provides styling, with Framer Motion used in the sign-up conversation and checkout. React Icons is used where icon components are imported in the UI.

Important frontend surfaces include:

- `app/landing/` for the public product landing experience.
- `app/dashboard/` for the authenticated user dashboard.
- `app/chat/` for authenticated chat list and conversation screens.
- `app/instantChat/` for public guest chat entry and guest conversation views.
- `app/persona/` for AI persona configuration and testing.
- `app/profile/` for billing, settings, preview, logout, and account deletion views.
- `app/auth/PhoneAuth.jsx` for sign-up, sign-in and password reset, shared by the landing page and `/auth/signin`.

## Backend / API Architecture

Backend behavior is implemented with Next.js route handlers under `app/api/`. Server routes handle authentication, user data, guest chats, persona AI calls, transcripts, spreadsheet export, Stripe billing, email flows, and avatar updates.

Shared backend helpers include:

- `app/utils/serverAuth.js` for bearer-token or session-cookie authentication, and required-auth responses.
- `app/utils/apiValidation.js` for bounded JSON body parsing, identifier validation, safe text truncation, and HTML escaping.
- `app/config/firebase-admin.js` for lazy Firebase Admin initialization behind a `server-only` boundary.
- `app/lib/stripe.js`, `app/services/emailService.js`, and `app/services/spreadsheetService.js` for server-side external service integration.

Several routes dynamically import controllers or services so privileged dependencies are loaded only when needed.

## Authentication Architecture

Ballpitt uses Firebase Authentication for identity and Firebase Admin for server-side verification.

The authentication flow includes:

- Browser sign-in with Firebase Auth.
- ID token submission to `/api/auth/set-token`.
- Server-side ID token verification through Firebase Admin.
- Creation of a Firebase Admin session cookie named `firebase-token`.
- Session verification in middleware for protected page and API areas.
- Shared route-level authentication through `getAuthenticatedUser` and `requireAuthenticatedUser`.

Middleware protects dashboard, profile, checkout, chat, persona, and selected API paths. Route handlers also perform resource-specific ownership checks before private reads or writes.

## Chat Architecture

Every chat is a guest chat: a visitor opens the host's link, and the host can read along and answer from the inbox.

Guest chats are represented by generated guest chat records in the `demochats` collection. The public guest flow resolves host context on the server, checks the host's subscription state, stores guest chat metadata in Firestore, and uses separate Realtime Database message paths for guest messages.

The visitor's browser asks for each AI reply. Several quick messages get one reply, and the assistant stays quiet when the host answers first. The chat closes after 75 quiet seconds.

When a visitor writes an email address or phone number, the host is emailed at once and the chat goes on. When the page is hidden or closed, the browser tells the server, which ends the chat once nothing new has been written for 80 seconds.

Transcripts are built on the server from the stored messages, and only when the visitor wrote something.

## AI Architecture

Every AI reply (guest chat and persona test) goes through `POST /api/users/persona/test`. Guests are identified by their open guest chat; hosts must be signed in.

AI responses are generated server-side through Google's GenAI SDK using Gemini model calls.

The persona system uses per-user persona settings such as persona name, personality, business prompt, and up to 8 product photos or videos, each with a name (`app/lib/personaPhotos.js`). The prompt lists those names only while the host's sharing switch is on. AI route handlers normalize and bound conversation history before invoking Gemini, build prompts from the host's persona/business context, and turn image-sharing tags in the reply into photos.

AI access is subscription-aware: hosted and guest persona flows check active or trialing subscription state before paid AI behavior is enabled.

This repository does not implement RAG, vector search, fine-tuning, or custom model training.

## Payments Architecture

Stripe is used for subscription billing.

Implemented payment flows include:

- Authenticated Checkout Session creation for monthly or yearly plans.
- Optional free-trial behavior based on prior Stripe or deleted-account records.
- Billing Portal session creation for linked Stripe customers.
- Webhook signature verification using the raw Stripe request body.
- One-time handling of each Stripe event (`app/lib/stripeEvents.js`), so a repeated delivery changes nothing.
- Firestore subscription synchronization for checkout completion and subscription create/update/delete. The subscription is read from Stripe again each time, because events can arrive out of order (`app/lib/subscription.js`).

Application feature checks rely on subscription fields synchronized into Firestore, including subscription status, Stripe customer ID, subscription ID, price ID, renewal/end dates, and active subscription flags.

## Transcript / Email Architecture

Transcript save routes fetch canonical messages server-side before persisting transcript records. The transcript controller stores one transcript per chat in Firestore and copies it to Google Sheets after the response is sent.

Resend is used for verification emails, password reset emails, and transcript delivery. A guest chat produces at most two emails, one for the lead and one when the chat ends, and the second only if the visitor wrote more after the first. A Firestore transaction prevents duplicates. Email HTML output escapes transcript content before rendering.

## Google Integration

Google Sheets export is implemented through the `googleapis` package with a service-account JWT. The spreadsheet service writes a `Chat Summary` sheet and per-chat message detail sheets. It creates missing sheets, writes headers, updates existing summary rows by chat ID, and refreshes per-chat message rows.

## Data Services

| Service | Role |
| --- | --- |
| Firestore | Users, guest chat metadata, transcripts, subscription state, deleted-account records, and verification-code records. |
| Realtime Database | Guest chat messages and typing state. |
| Firebase Storage | Profile, avatar, persona, and chat media upload surfaces where initialized by the app. |

No `firestore.rules` file is currently version-controlled in this repository. Server-side Firebase Admin authorization is enforced separately by application code.

## Client vs Server Boundaries

Client-safe code uses the Firebase browser SDK and public Firebase configuration values. These values may be exposed to the browser and are separate from privileged server credentials.

Server-only modules own Firebase Admin credentials, Gemini API keys, Stripe secret and webhook secret access, Resend credentials, and Google Sheets service-account credentials. The repository uses `server-only` imports on several privileged modules to reduce accidental client bundling.

## Portfolio Preview Mode

With `NEXT_PUBLIC_PORTFOLIO_MODE=true` and no Firebase server key, the app runs as a demo: middleware lets every page through and the screens use `app/utils/sampleData.js` and `app/contexts/SampleChatProvider.jsx` instead of real services. `app/utils/demoMode.js` decides this on the server and `next.config.js` passes the result to the browser. A Firebase server key switches demo mode off.

## Project Structure

```text
app/
  api/              Server routes for auth, users, chat, guest chat, AI, billing, email, transcripts, and integrations
  auth/             Sign-in, signup, verification, and password reset UI
  chat/             Authenticated chat list and conversation screens
  instantChat/      Public guest chat entry and conversation screens
  dashboard/        Authenticated dashboard
  persona/          Persona configuration and AI testing UI
  profile/          Profile, billing, settings, preview, logout, and deletion UI
  landing/          Public landing page and sections
  components/       Shared and app-specific UI components
  contexts/         Auth, chat, guest chat, sample chat, and toast providers
  controllers/      Data operations for users and transcripts
  services/         Email, verification, and Google Sheets services
  utils/            Auth, validation, Firebase and transcript utilities
public/             Static assets, SVGs, images, and fonts
```

## External Services

| Service | Purpose |
| --- | --- |
| Firebase Authentication | User identity and browser authentication. |
| Firebase Admin SDK | Server-side auth verification and privileged Firestore access. |
| Firestore | Application metadata, users, transcripts, subscriptions, and guest chat records. |
| Firebase Realtime Database | Realtime guest chat messages. |
| Firebase Storage | Uploaded profile, persona, and chat media. |
| Gemini / Google GenAI | Server-side AI sales assistant responses. |
| Stripe | Subscription checkout, billing portal, and webhook lifecycle sync. |
| Resend | Verification, password reset, and transcript emails. |
| Google Sheets / Google APIs | Transcript export to spreadsheet tabs. |
| Vercel Analytics | Frontend analytics component in the root layout. |

## Deployment Considerations

Deployment requires environment variables for Firebase client configuration, Firebase Admin credentials, Gemini, Stripe, Resend, Google Sheets, app URL, and portfolio preview behavior.

Production setup should include correct Stripe webhook configuration, runtime access to external API credentials, and Firebase project/database/storage configuration. The app does not currently include a version-controlled `firestore.rules` file, so Firebase rule configuration should be reviewed and managed deliberately outside this repository or added as code in a future change.
