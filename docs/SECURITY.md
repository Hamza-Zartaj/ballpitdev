# Ballpitt Security

## Scope

This document describes security-relevant behavior currently implemented in the Ballpitt repository. It is not a compliance certification, penetration test report, or independent security audit.

The goal is to make the application's authentication, authorization, secret handling, and known limitations clear for technical reviewers without overstating the security posture.

## Authentication

Ballpitt uses Firebase Authentication for user identity and Firebase Admin for server-side verification.

Implemented authentication controls include:

- Firebase browser authentication for user sign-in.
- Firebase ID token verification in `/api/auth/set-token` before creating an application session cookie.
- Firebase Admin session-cookie verification for server-side session checks.
- Shared authentication helpers in `app/utils/serverAuth.js`.
- Middleware protection for dashboard, profile, checkout, chat, persona, and selected API paths.
- Route-level authentication for private operations such as persona settings, profile changes, billing and account deletion.
- Email codes tied to one exact address and one purpose, checked in a transaction with five attempts. Signup checks the code again on the server.

## Authorization / Ownership

Ballpitt enforces ownership checks in application code before accessing or modifying private resources.

Examples verified in source include:

- Profile updates accept a fixed list of fields. Subscription fields and the email can't be changed from the browser.
- Persona settings, including the business instructions, are readable and writable only by their owner.
- Other people see only a host's name and assistant name.
- Billing Portal and checkout routes load the authenticated user's Firestore record before performing Stripe operations.

The current source does not implement role-based permissions, so this document does not describe the app as RBAC-based.

## Session Security

The app creates a Firebase Admin session cookie named `firebase-token` after verifying a Firebase ID token.

Verified cookie properties:

- `httpOnly: true`
- `secure: true` only when `NODE_ENV === "production"`
- `sameSite: "lax"`
- `path: "/"`
- `maxAge`: 7 days

Server-side checks call Firebase Admin verification with revocation checks enabled for both session cookies and bearer tokens where used by shared auth helpers.

## Server / Client Boundaries

Privileged backend modules are marked with `server-only` in several places, including Firebase Admin initialization, shared server auth helpers, API validation helpers, email service, spreadsheet service, and transcript controller logic.

Server-only credentials and secrets include:

- Firebase Admin service-account credentials.
- Gemini API key.
- Stripe secret key.
- Stripe webhook secret.
- Resend API key and sender configuration.
- Google Sheets service-account email and private key.

Client-safe Firebase configuration is read separately through the browser-public `NEXT_PUBLIC_FIREBASE_*` variables. Privileged Firebase Admin credentials are initialized separately on the server.

## API Input Handling

Shared input handling is implemented in `app/utils/apiValidation.js`:

- `readJsonBody` rejects empty request bodies, invalid JSON, and payloads over a route-specified byte limit.
- `isValidId` validates identifier shape, length, and optional prefixes.
- `toSafeText` truncates user-controlled text before reuse in selected prompts or stored fields.
- `escapeHtml` escapes transcript email content before rendering HTML.

Multiple route handlers use bounded JSON parsing and explicit field validation for signup, guest chat, transcript, persona, profile, email verification, and password reset flows.

## Guest Chat Security

Guest chat creation is handled server-side. The route validates the host identifier, loads the host from Firestore, verifies that the host has active or trialing subscription state, and creates a guest chat record in Firestore with generated guest identifiers.

Public guest responses are shaped to avoid returning full private host records. AI responses for guest chats rely on server-side host and subscription validation instead of trusting arbitrary client-supplied persona state.

## Transcript Security

Transcript persistence uses server-side message retrieval before saving transcript records.

Verified controls include:

- Transcript saves require a valid guest chat ID and existing guest chat record.
- A chat in which the visitor wrote nothing is not saved or emailed.
- Hosts can switch the emails off in their profile settings.
- Transcript email delivery uses a Firestore transaction gate to avoid duplicate sends, with at most two emails per chat.
- Transcript email rendering escapes message text and related transcript fields.

## AI Access Controls

Gemini requests are made from server-side routes and utilities, not directly from browser code.

Implemented AI protections include:

- Server-side access to `GEMINI_API_KEY`.
- Persona data loaded from server-side user or guest chat records.
- Conversation history normalized and bounded before Gemini requests.
- Text fields truncated before inclusion in prompts.
- AI replies only for a host testing their own assistant, or an open guest chat.
- Host subscription checks before paid hosted or guest persona responses.
- Photos are sent only from the host's gallery, and only while the sharing switch is on.

The current source does not implement distributed rate limiting, custom model training, fine-tuning, vector search, or RAG.

## Stripe Security

Stripe integration is handled server-side.

Verified controls include:

- Server-side Stripe secret usage through the Stripe library.
- Authenticated checkout session creation tied to the authenticated Firebase UID.
- Billing Portal session creation only for the authenticated user's linked Stripe customer.
- Webhook signature verification using Stripe's raw request body handling.
- Each Stripe event is processed once, even if Stripe delivers it again. A failed one is retried.
- Someone with a running subscription can't start a second one.
- An account is deleted only after its subscriptions are canceled.
- Subscription state synchronized into Firestore by webhook handlers.
- Subscription status fields used by application access checks.

The repository does not claim PCI compliance. Card collection and payment handling are delegated to Stripe-hosted flows.

## Demo Mode

Demo mode skips login because it holds no real data. It only runs when `NEXT_PUBLIC_PORTFOLIO_MODE=true` and no Firebase server key is configured, so it cannot open up a real deployment.

## Privacy Protections

Verified privacy-oriented behavior includes:

- Guest chat public responses use a reduced guest chat shape.
- Transcript email HTML escapes user-controlled content.

## Security Headers

`next.config.js` configures the following headers for all routes:

- `Referrer-Policy: no-referrer`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`

No other security headers are documented here because they were not configured in the inspected source.

## Environment / Secret Management

`.gitignore` excludes `.env*` files while allowing `.env.example` to remain version-controlled as a placeholder template. It also excludes local certificates/keys, logs, build outputs, Vercel metadata, and TypeScript build info.

The repository separates browser-public Firebase configuration from privileged server secrets. Production deployments must provide real secrets through the hosting environment rather than committing them to source control.

## Firestore Rules

No `firestore.rules` file is currently version-controlled in this repository.

Server-side Firebase Admin authorization is separately enforced by application route logic, but Firebase Security Rules should still be reviewed and managed deliberately for any client-side Firebase access used by the app.

## Dependency Security

A current `npm audit --json` run reports:

| Severity | Count |
| --- | ---: |
| Moderate | 8 |
| High | 12 |
| Critical | 0 |
| Total | 20 |

The reported fixes require major-version upgrades of `firebase`, `resend` and `next`, so they were not forced. The repository should not be described as vulnerability-free.

## Known Limitations

- No `firestore.rules` file is currently committed. The guest chat reads and writes `demochats`, `demoMessages` and `demoTyping` from the browser, so those need rules.
- Deleting an account does not remove its uploaded files from Firebase Storage.
- The public routes that send verification codes and transcript emails have a cooldown per email or chat, but no rate limit per visitor.
- Subscriptions can be matched to a user by email when Stripe sends no user ID.
- Dependency audit findings remain because npm's proposed fixes require breaking or major-version remediation.
- External services depend on correct production environment configuration.
- Public Firebase client access should be reviewed alongside Firebase Security Rules before sensitive or high-scale production use.
- Application security should be independently reviewed before handling sensitive production workloads.

## Responsible Disclosure

Please report security concerns privately rather than opening public issues with sensitive exploit details.

Contact: [hamza.zartaj.work@gmail.com](mailto:hamza.zartaj.work@gmail.com)
