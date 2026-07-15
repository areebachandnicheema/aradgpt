# ARAD GPT

"One Intelligence. Infinite Possibilities."

This repo currently contains **two working pieces** of the ARAD GPT product, and is missing one big piece. Read this before deploying anything, so you know what you're actually pushing live.

| Piece | Status | Where |
|---|---|---|
| Marketing landing page | ✅ Complete, static | `/landing` |
| API backend | ✅ Skeleton implemented (auth, chat, workspaces, files, billing, admin) | `/backend` |
| **Web app frontend** (auth, dashboard, chat, image/video/audio studio, admin, billing) | ✅ Built this pass — installable as a PWA | `/frontend` |
| Native iOS/Android app | ✅ Capacitor wrapper configured — wraps the deployed web app | `/frontend` (see `frontend/README.md`) |
| Document AI / Study Hub / Business Hub / Dev Studio / Automation / Marketplace | ❌ Not built yet — same architecture, new routes | — |
| Generation worker (actually calls image/video/audio providers) | ✅ Built — standalone process, deploy as a second service | `backend/src/worker` |

The original spec asked for a full AI-OS platform. What now exists: the **landing page**, a working **backend API** with a **generation worker** that actually calls image/video/audio providers, and a **web + installable + native-wrapped frontend** covering auth, chat, the three generation studios, admin gifting, and billing. The remaining feature modules (Study Hub, Business Hub, Dev Studio, etc.) are the honest gap — see `frontend/README.md` and `backend/README.md` for exactly what's left and how to extend each.

## Structure

```
arad-gpt/
├── landing/           static marketing site (index.html, self-contained)
├── backend/           Node.js + TypeScript + Express API
│   ├── src/
│   ├── db/schema.sql
│   ├── Dockerfile
│   └── README.md      full backend docs — deployment, env vars, DB
├── frontend/           Next.js app — the actual product UI
│   ├── src/app/(auth)  login, Google OAuth callback
│   ├── src/app/(app)   dashboard, chat, studios, admin, billing
│   ├── capacitor.config.ts   native iOS/Android wrapper config
│   └── README.md       frontend docs — deploy, PWA, native app builds
└── .github/workflows/ci.yml   typecheck + build on PR, auto-deploy to Railway on merge to main
```

## Quick start — deploying what exists today

1. **Landing page** → deploy `/landing` to GitHub Pages, Vercel, Netlify or Cloudflare Pages (static, zero config).
2. **Backend API** → follow `backend/README.md` (Supabase for DB/auth, Cloudflare R2 for storage, Upstash for Redis, Railway for hosting, Stripe for billing).
2b. **Generation worker** → deploy `backend/Dockerfile.worker` as a *second* Railway service pointed at the same repo — the studios won't produce real images/video/audio without it. Details in `backend/README.md` under "Generation worker".
3. **Frontend (web + PWA)** → follow `frontend/README.md`, deploy to Vercel with root directory `frontend`.
4. **Native iOS/Android** → also in `frontend/README.md`: Capacitor wraps the deployed Vercel URL into an installable app for both stores.
5. **GitHub Actions** → once you add `RAILWAY_TOKEN` under repo *Settings → Secrets → Actions*, every push to `main` auto-deploys the backend.

Pushing this to GitHub does **not**, by itself, make the app live — GitHub hosts the code (and, optionally, the static landing page via GitHub Pages). The backend needs Railway/Render/Fly, the database needs Supabase, and the frontend needs Vercel (or similar). Each of those has its own free tier, so the whole stack can be live at zero cost while you're testing.

## Admin free premium + gifting premium to any user

Already implemented in the backend, no extra work needed:

- Every metered action (chat, image/video/audio generation) checks `users.is_admin` before charging credits. Admins are never charged, on any workspace.
- To make yourself the first admin, sign up once, then run in Supabase's SQL editor:
  ```sql
  update users set is_admin = true where email = 'you@yourdomain.com';
  ```
- To gift premium to any other user by email (they must have signed up first):
  ```bash
  curl -X POST https://api.aradgpt.com/api/admin/grant-premium \
    -H "Authorization: Bearer $ADMIN_JWT" \
    -H "Content-Type: application/json" \
    -d '{"email":"friend@example.com","plan":"studio","note":"beta tester"}'
  ```
  `POST /api/admin/revoke-premium` reverses it. `GET /api/admin/grants` lists gift history. Full details in `backend/README.md`.

## Google sign-in

Also already wired up, via Supabase Auth (not custom code in this backend) — see the "Google sign-in" section of `backend/README.md` for the exact Google Cloud Console + Supabase dashboard steps and the frontend snippet to call.

## What's still missing before this is the full original vision

1. **Feature modules beyond chat + 3 studios** — Document AI, Study Hub, Business Hub, Developer Studio, Automation builder, Marketplace, custom personas, command palette, universal search, split workspace. Each is a new route in `frontend/src/app/(app)/` following the same pattern already established (fetch/stream from a backend endpoint, render in a glass panel) — the architecture supports adding them incrementally.
2. **App store polish for the native wrapper** — real app icons, screenshots, privacy policy page, and a second Google OAuth client per platform. The Capacitor scaffold itself is done.

Done this pass: the **generation worker** (`backend/src/worker`) — it claims queued `generations` rows, calls a real image/video/audio provider, uploads the result to R2, and marks the job `completed`. It must be deployed as its own process/service (see `backend/README.md`) — it does not run inside the API server.
