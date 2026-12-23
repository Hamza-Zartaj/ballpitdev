# Ballpitt

An AI sales chat for small businesses. A host shares one link; visitors chat with the host's AI assistant, and the host gets the conversation by email.

Built for a freelance client in 2025. The client's version is no longer maintained, so this repository runs as a **demo**: every screen works with sample data and no accounts or API keys.

![Landing page](docs/screenshots/landing.jpg)

| Guest chat | Dashboard | Chats | AI persona |
| --- | --- | --- | --- |
| ![Guest chat](docs/screenshots/guest-chat.jpg) | ![Dashboard](docs/screenshots/dashboard.jpg) | ![Chat list](docs/screenshots/chats.jpg) | ![Persona settings](docs/screenshots/persona.jpg) |

## Try it

```bash
npm ci
npm run dev
```

Open http://localhost:3000. To see both sides of the product:

1. **Host:** choose "Get started free" and sign up (any email, any 4 digits as the code).
2. **Visitor:** open the instant chat link from the dashboard and send a message. Leave an email or phone number to see the lead the host would get. The chat closes after 75 quiet seconds, like the live app.

## What it does

- **Guest chat:** a public link per host, with consent, typing indicator, photo and video messages, and an automatic close after 75 seconds of silence.
- **AI persona:** the host sets a name, tone, business description and up to 8 named photos or videos, then tests the assistant before sharing it. The assistant sends the matching photo when a visitor asks to see something. Replies come from Google Gemini.
- **Leads by email:** the host is emailed through Resend the moment a visitor leaves an email or phone number, and gets the full conversation when the chat ends. Chats can also be copied to Google Sheets.
- **Live inbox:** hosts read chats and answer in person, over Firebase Realtime Database.
- **Subscriptions:** Stripe Checkout with a 7-day trial, the billing portal, and webhooks that switch AI replies on and off.
- **Accounts:** sign-up and sign-in as a conversation, email codes, password reset and account deletion.

## Tech stack

Next.js 15 (App Router), React 18, Tailwind CSS 3, Firebase (Auth, Firestore, Realtime Database, Storage), Stripe, Google Gemini, Resend and the Google Sheets API.

## How it fits together

```mermaid
flowchart LR
    Visitor --> Guest[Guest chat]
    Host --> App[Dashboard, inbox, persona, billing]
    Guest --> RTDB[(Realtime Database)]
    App --> RTDB
    Guest --> API[Next.js API routes]
    App --> API
    API --> Firestore[(Firestore)]
    API --> Gemini
    API --> Stripe
    API --> Resend
    API --> Sheets[Google Sheets]
```

More detail: [architecture](docs/ARCHITECTURE.md) and [security](docs/SECURITY.md).

## Demo mode and the real app

`npm run dev` turns demo mode on through `.env.development`. To host the demo, build with `NEXT_PUBLIC_PORTFOLIO_MODE=true` and set no Firebase server keys. As soon as a Firebase server key is present, demo mode switches itself off, so it can't bypass login on a real deployment.

To run the real app, copy `.env.example` to `.env.local` and fill it in. The file explains where each key comes from.

## Scripts

```bash
npm run dev        # development server, demo mode on
npm run lint       # ESLint
npm test           # Node's built-in test runner
npm run typecheck  # TypeScript, light checks only (the code is JavaScript)
npm run build      # production build
npm start          # serve the build
```

## Known limitations

- After a visitor closes the tab, the server waits for the chat to go quiet before it emails the transcript. If the server stops during that wait, that email is lost. Leads with contact details are emailed at once.
- The public routes that send codes and transcript emails have no rate limit per visitor.
- `firestore.rules` is not in the repository. Rules must be set in the Firebase console.
- Automated tests cover the rules for photos, contact details, verification codes and Stripe subscriptions, not the screens.

## Author

**Muhammad Hamza**, full-stack developer

[GitHub](https://github.com/Hamza-Zartaj) · [LinkedIn](https://www.linkedin.com/in/muhammad-hamza-476687388) · [hamza.zartaj.work@gmail.com](mailto:hamza.zartaj.work@gmail.com)
