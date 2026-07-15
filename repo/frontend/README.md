# ARAD GPT — Frontend

Next.js 14 (App Router) + TypeScript + Tailwind. Talks to the `backend` API in this repo. Built to the design spec in the original brief: deep black / midnight blue / royal purple / electric cyan, glass panels, 28px rounded corners, an animated "Orb" as the signature motif.

## What's actually built

- **Auth**: email/password + Google, via Supabase Auth (`/login`, `/callback`)
- **Dashboard**: quick actions into chat and the studios
- **Chat**: real token-by-token streaming against `POST /api/chat/messages` (SSE)
- **Image / Video / Audio Studio**: real job creation + polling against `/api/generations`. Jobs go `queued → processing → completed`, but nothing renders as a finished image/video yet, because the backend README explicitly flags the generation **worker** (the process that actually calls an image/video/audio provider) as not built. This UI already speaks the full contract — plug a worker in and results start appearing with no frontend changes.
- **Admin panel**: gift/revoke premium by email, gift history — calls the admin endpoints directly
- **Billing**: Stripe Checkout redirect for the Studio/Enterprise plans

## Not built yet (roadmap, same architecture)

Document AI, Study Hub, Business Hub, Developer Studio, Automation builder, Marketplace, personas, command palette, split workspace, universal search. The dashboard has a placeholder card acknowledging this rather than pretending it's there. Each of these is a new route under `src/app/(app)/` following the exact same pattern as the studio pages — fetch/stream from a backend endpoint, render in a glass panel.

## Local setup

```bash
cp .env.example .env.local   # fill in Supabase + API URL
npm install                  # also generates package-lock.json — commit it so CI can cache installs
npm run dev                  # http://localhost:3000
```

## Deploying the web app

Deploy to Vercel (matches the backend README's recommended stack):

1. Push this repo to GitHub (already done if you're reading this from the packaged zip).
2. In Vercel: **New Project → Import** this repo, set the **root directory to `frontend`**.
3. Add environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL` (your Railway backend domain).
4. Deploy. Set `CLIENT_ORIGIN` on the backend to this Vercel domain so CORS allows it.

## Making it installable (PWA)

Already wired: `public/manifest.json` + `public/sw.js`, registered in `src/app/layout.tsx`. Once deployed over HTTPS, Chrome/Edge/Safari will offer "Install app" / "Add to Home Screen" automatically — no extra work. Replace the placeholder icon references (`/icon-192.png`, `/icon-512.png`) with real PNGs before shipping; any 192×192 and 512×512 exports of your logo work.

## Making it a native iOS/Android app (Capacitor)

This wraps your **already-deployed** Vercel URL in a native shell — the fastest real path to the App Store / Play Store without maintaining a second codebase. It is not a full native rewrite; for a fully offline-capable native app with native-only APIs, a separate React Native or Swift/Kotlin build would be the next step, which is a much larger project than this wrapper.

```bash
npm install
npx cap init "ARAD GPT" com.aradgpt.app
npx cap add ios       # requires Xcode, macOS
npx cap add android   # requires Android Studio
```

Edit `capacitor.config.ts` — set `server.url` to your real production domain (already scaffolded to `https://app.aradgpt.com`, change it to yours). Then:

```bash
npx cap open ios       # opens Xcode — set your Apple team, build & submit via App Store Connect
npx cap open android   # opens Android Studio — build a signed AAB, submit via Play Console
```

Each store also needs: an app icon set, screenshots, a privacy policy URL, and (for Google Sign-In specifically) a second OAuth client per platform in Google Cloud Console — web login continues to work as-is since it's all Supabase-hosted.
