# CLAUDE.md

Guidance for Claude Code in this repo. Migrated from Codex; there was no AGENTS.md or other agent-instruction file to carry over (checked working tree and all git history).

## Project overview
**Ballpitt**: an AI-powered sales-chat SaaS. Signed-in "hosts" configure an AI persona; public visitors chat with it through the host's link; hosts pay by Stripe subscription, which gates AI replies. Not a store.

**This repo is the user's finished resume project (2026-12-23). It runs as a demo on sample data, with no keys.**
Details: `docs/ARCHITECTURE.md` and `docs/SECURITY.md` (read them before touching auth, Stripe or chat).

## Tech stack
Next.js 15.5 App Router, React 18, **plain JS/JSX** (not TS; `checkJs: false`), Tailwind 3, Framer Motion, Firebase (Auth, Firestore, Realtime DB, Storage) + firebase-admin, Stripe, Gemini via `@google/genai`, Resend (email), `googleapis` (Sheets export). npm only; `.npmrc` sets `legacy-peer-deps=true`.

## Commands
```
npm ci               # install
npm run dev          # demo mode on, via the committed .env.development
npm run build / npm start
npm run lint         # eslint, includes .jsx
npm test             # node --test: app/lib/*.test.js (photos, contact details, codes, subscriptions, Stripe events)
npm run typecheck    # checks little, because checkJs is false
npm audit            # 20 findings left (12 high), all need major upgrades of firebase, resend or next
```
- Always run a production build after removing exports: dev mode doesn't catch missing imports in routes nobody opened.
- Stop the dev server before `npm run build`; both write to `.next`.
- No CI, Dockerfile or `vercel.json`. The user deploys it.

## Folder structure
- `middleware.js`: session-cookie gate
- `app/api/**/route.js`: auth, avatar, demo/users, stripe, transcripts/save, users
- `app/<page>/`: dashboard, chat, instantChat/[host], checkout, persona, profile, auth/signin, policy, terms; landing at `app/page.jsx` + `app/landing/`
- `app/auth/PhoneAuth.jsx`: the one phone sign-up, sign-in and reset flow (landing page and `/auth/signin`)
- `app/components/AppShell.jsx`: the app's column layout; `app/chat/common/ChatParts.jsx`: shared chat UI
- `app/utils/demoMode.js`, `app/utils/sampleData.js`, `app/contexts/SampleChatProvider.jsx`: demo mode
- `app/controllers/` (users, transcripts), `app/services/` (email, Sheets, verification), `app/lib/` (Stripe, and small tested rules without imports)
- `app/config/`: `firebase.js` (client; exports are null without keys), `firebase-admin.js` (server, lazy)

## Architecture notes
- **Auth**: client Firebase Auth → `POST /api/auth/set-token` verifies the ID token and mints a 7-day session cookie `firebase-token` (httpOnly, sameSite lax, secure in prod). `middleware.js` verifies it for `/dashboard /profile /checkout /chat /persona`. **No `/api` route is in the matcher**, so they depend entirely on route-level checks (`app/utils/serverAuth.js`: Bearer ID token or cookie, revocation-checked).
- **Demo mode**: on only when `NEXT_PUBLIC_PORTFOLIO_MODE=true` **and** no Firebase Admin key is set. Decided in `next.config.js` (`DEMO_MODE`) and rechecked on the server in `demoMode.js`. Works in production builds. Client code imports `isDemoMode`; Firebase is only loaded outside demo mode.
- **Chat data**: every chat is a guest chat. Firestore `demochats` (ids prefixed `guest-`) holds metadata; Realtime DB `demoMessages/{id}` and `demoTyping/{id}` hold messages and typing. The old host-to-host chat was removed 2026-12-23: nothing could start one.
- **Server data access**: always the Admin SDK (`adminDb`, `adminRtdb`). The browser SDK has no login on the server.
- **Guest chat lifecycle** (called "demo" in the code, a leftover name from the dating-site era; it is the core product, not a demo): a visitor opens the host's link (`/instantChat/[host]`), and `app/contexts/DemoChatProvider.jsx` runs a **75-second client-side inactivity timer** (`INACTIVITY_TIMEOUT_MS`). When it fires, `endChat()` posts `reason: "ended"` to `/api/transcripts/save`, then marks `demochats/{id}.ended`. A message with an email or phone number (`app/lib/contact.js`) posts `"lead"` at once and the chat goes on. Hiding the page posts `"leaving"` with `sendBeacon`: the server waits 80 seconds and ends the chat if nothing new was written. The guest's tab also asks for the AI replies: quick messages get one reply, and a host message cancels it.
- **AI**: every live reply goes through `POST /api/users/persona/test`. Guests pass their `guest-` chat ID (must exist and be open); hosts must be signed in and can only test their own persona. Returns `{ message, images }` with photo tags already removed; photos are `{ url, name, type }` and only sent when `shareImage` is on (`app/lib/personaPhotos.js`). `buildSystemPrompt` includes the persona, website and qualification criteria. Model: `gemini-3.5-flash-lite`, hardcoded.
- **Stripe**: Firestore user docs (`hasSubscription`, `subscriptionStatus`) are the source of truth for paid features. Written by `stripe/webhook` (signature-verified, raw body, each event handled once through `handleOnce`, subscription re-read from Stripe) and `stripe/sync`. `create-checkout-session` uses `client_reference_id = uid` with a 7-day trial unless a prior subscription or deleted-account record exists.
- **Transcripts**: `api/transcripts/save` → `transcriptController.deliver` (server fetch; skipped when the visitor wrote nothing) → Firestore `chatTranscripts` → Sheets sync in `after()` + Resend email (HTML-escaped). At most two emails per chat: `leadEmail` and `transcriptEmail` on the `demochats` doc are claimed in a Firestore transaction, and the second is skipped if the visitor wrote nothing after the first. `/api/sms/send` was merged into this route 2026-12-23.
- **Demo lead card**: `SampleChatProvider` adds a `type: "lead"` message that shows what the host would be emailed.

## Conventions
- JS/JSX only. Components PascalCase `.jsx`; utils/controllers camelCase `.js`; route files `route.js`; imports via `@/` alias.
- Tailwind 3 + `app/globals.css`; no CSS modules. State via React Context + hooks (no Redux/Zustand/SWR).
- Keep `import "server-only"` on server modules (`serverAuth`, `firebase-admin`). Never import admin code into client components.
- API routes: validate bodies with `readJsonBody` (byte limit) + `isValidId`/`toSafeText` from `app/utils/apiValidation.js`; escape user text in emails (`escapeHtml`); return `{ error }` JSON with explicit status codes; ownership checks in code (no RBAC).
- Never commit secrets; `.env*` is gitignored except `.env.example`. Do not log credentials.
- Existing style is mixed (quotes, semicolons, `export const X = async` vs `export async function`); match the file you are editing rather than reformatting. No Prettier config.

## Environment variables (names only; see `.env.example`)
Firebase client (`NEXT_PUBLIC_FIREBASE_*`, falling back to legacy `FIREBASE_*`); Firebase Admin (`FIREBASE_ADMIN_PROJECT_ID/CLIENT_EMAIL/PRIVATE_KEY`, or `FIREBASE_ADMIN_SDK_KEY` JSON, `FIREBASE_ADMIN_DATABASE_URL`); `GEMINI_API_KEY`; `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_MONTHLY_PRICE_ID/YEARLY_PRICE_ID`; `RESEND_API_KEY`, `RESEND_FROM_EMAIL`; `GOOGLE_SHEETS_SPREADSHEET_ID/SERVICE_ACCOUNT_EMAIL/PRIVATE_KEY`; `APP_URL`, `NEXT_PUBLIC_PORTFOLIO_MODE`.
`.env.example` was rewritten 2026-12-23 to match the code and documents every external service. The Gemini model is hardcoded, not an env var.

## Known issues / fragile areas
Never tested with real keys: login, payments, live AI replies, emails, uploads, Sheets.
- The wait after a closed tab runs inside the request (up to 4 minutes, `maxDuration = 300`), so it is lost if the server stops meanwhile. Contact details are never affected: they are emailed at once.
- No per-visitor rate limiting on the public code-sending, signup and `api/transcripts/save` routes.
- `stripe/webhook` `findUserDoc`, `sync` and `create-checkout-session` can match a user by email, which could link the wrong account.
- Deleting an account leaves its uploaded files in Firebase Storage.
- No `firestore.rules` in the repo. No CSP/HSTS/Permissions-Policy.
- Leftover names: `demochats`, `api/demo/users`.
- React 18 with Next 15, installed through `legacy-peer-deps`.

## Team & Model Usage
Usage is limited, so each model only does the work it's needed for.

**Sonnet 5.6 (main session): does the coding directly**
- Features with a clear plan, bug fixes, UI/styling/animation work, tests, refactors across a few files
- Small edits it can do in one or two steps; don't spawn an agent for those

**Opus 5.6 (plan mode): only for the parts that matter**
- Plan mode before new features, architecture decisions, multi-file changes, and anything in this project's risky areas

**Haiku 5.5 (subagents): cheap helpers**
- Searching the codebase, reading and summarizing files, web lookups
- Small mechanical edits: renames, copy tweaks, one-line fixes

**Workflow**
1. Big or risky task → plan mode (Opus) first; otherwise Sonnet just starts.
2. Hand searches and mechanical work to Haiku subagents with a self-contained brief: files, exact change, rules from CLAUDE.md, what "done" looks like.
3. Review the diff of any delegated work before reporting it done.

### Risky areas in this project (plan mode first)
- **Stripe / subscription state**: `app/api/stripe/{webhook,sync,create-checkout-session,create-portal-session,delete-account}`. Firestore subscription fields gate paid AI; trial eligibility and account deletion/cancellation order matter.
- **Auth & sessions**: `middleware.js`, `app/utils/serverAuth.js`, `app/api/auth/*` (esp. `set-token`), and the portfolio-mode bypass. Routes outside the middleware matcher rely on route-level checks.
- **Gemini / persona**: `api/users/persona/test`. Cost, plus prompt-injection exposure from guest-supplied text.
- **Unauthenticated write/send paths**: `api/transcripts/save`, verification/password-reset/signup routes (spam cost, account enumeration).
- **Data layer & exports**: `app/config/firebase-admin.js`, `controllers/userController.js` (account deletion, profile), transcript email and Sheets export (`transcriptController`, `emailService`, `spreadsheetService`). Admin SDK bypasses Firestore rules; credentials come from env.

## Git Rules
- Never commit, push, create branches, or open pull requests. I handle all Git and GitHub actions myself.
- You may run read-only Git commands (git status, git diff, git log) to understand changes.
- When a task is done, tell me which files changed so I can review and commit them myself.
