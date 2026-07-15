# ARAD GPT — API Server

Node.js + TypeScript + Express backend. Handles auth verification, chat streaming, workspaces, file uploads, credits/billing, and generation job orchestration. Pairs with a Postgres database (Supabase), Redis, and S3-compatible object storage (Cloudflare R2).

## Architecture at a glance

```
client (Next.js) ─▶ API server (this repo) ─▶ Postgres (Supabase)
                          │                 └▶ Redis (rate limits)
                          ├─▶ Anthropic API (chat)
                          ├─▶ Cloudflare R2 (file storage, presigned URLs)
                          └─▶ Stripe (billing)

generation worker (backend/src/worker, separate process) ─▶ Postgres (claims queued rows)
                          ├─▶ Image/Video/Audio providers (actually generates the result)
                          └─▶ Cloudflare R2 (uploads the result, direct SDK write)
```

- **Auth**: Supabase Auth issues the session JWT on the client; this server verifies it locally against `SUPABASE_JWT_SECRET` on every request — no round trip to Supabase per call.
- **Chat**: `/api/chat/messages` streams tokens back over Server-Sent Events as Anthropic generates them, and persists both sides of the conversation.
- **Generation**: image/video/audio requests are written as `queued` jobs and charged credits immediately. A separate worker process (`backend/src/worker`, run via `npm run worker:dev` locally or as its own container in production — see "Generation worker" below) claims those jobs, calls the actual provider, and flips them to `completed`. The API process does not run this loop itself — deploy the worker as a second service or nothing ever finishes.
- **Files**: uploads never pass through the API — the server only issues a presigned R2 URL and records the metadata once the client confirms the upload.
- **Credits**: every metered action goes through `chargeCredits`, which takes a row lock on the workspace so concurrent requests can't overdraw the balance.

## Local setup

```bash
cp .env.example .env        # fill in real values
npm install
npm run dev                 # API — tsx watch, http://localhost:8080
npm run worker:dev          # generation worker — separate terminal, no HTTP port
```

Nothing renders in the image/video/audio studios without the worker running — the API only ever writes `queued` rows.

Or run the whole stack (API + worker + Postgres + Redis) with Docker:

```bash
docker compose up --build
```

Load the schema into Postgres the first time:

```bash
psql "$DATABASE_URL" -f db/schema.sql
```

## Deploying it for real

You have two realistic paths. Pick managed unless you specifically need to self-host.

### Path A — Managed (fastest, recommended)

1. **Database — Supabase**
   - Create a project at supabase.com.
   - Paste `db/schema.sql` into the SQL editor and run it.
   - Copy `Project Settings → API`: `SUPABASE_URL`, `service_role` key, and `JWT Secret` (under `Auth → Settings`).
   - Copy `Project Settings → Database → Connection string` for `DATABASE_URL` (use the pooled connection string, port 6543, for serverless-friendly connections).

2. **Object storage — Cloudflare R2**
   - Create a bucket in the Cloudflare dashboard.
   - Create an R2 API token → gives you `STORAGE_ACCESS_KEY_ID` / `STORAGE_SECRET_ACCESS_KEY`.
   - `STORAGE_ENDPOINT` is `https://<account_id>.r2.cloudflarestorage.com`.
   - Attach a public custom domain to the bucket for `STORAGE_PUBLIC_URL`, or use R2's dev subdomain while testing.

3. **Redis — Upstash**
   - Create a free Redis database at upstash.com, copy the connection string into `REDIS_URL`.

4. **Billing — Stripe**
   - Create two recurring Prices (Studio, Enterprise) in the Stripe dashboard; put their IDs into `PLAN_PRICE_IDS` in `billing.controller.ts`.
   - Add a webhook endpoint pointing at `https://your-api-domain/api/billing/webhook`, subscribed to `checkout.session.completed` and `customer.subscription.deleted`. Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.

5. **The API server — Railway (or Render / Fly.io, same idea)**
   - Push this repo to GitHub.
   - In Railway: `New Project → Deploy from GitHub repo`.
   - Add all variables from `.env.example` as Railway environment variables.
   - Railway detects the `Dockerfile` automatically and builds it — no extra config needed. Build command `npm run build`, start command `node dist/index.js` if you deploy without Docker instead.
   - Generate a public domain for the service (Railway → Settings → Networking).

5b. **The generation worker — second Railway service, same repo**
   - In the same Railway project: `+ New → GitHub Repo` again, pointing at this same repo/root (`backend`).
   - Set its Dockerfile path to `Dockerfile.worker` (Railway → Settings → Build → Dockerfile Path). This is a distinct image from the API's `Dockerfile` — same source, different entrypoint (`dist/worker/index.js`, no HTTP server).
   - Add the same environment variables as the API service, plus the `IMAGE_GEN_*` / `VIDEO_GEN_*` / `AUDIO_GEN_*` provider keys (the API doesn't need these; the worker does).
   - No public domain needed — this service only talks to Postgres and outbound to the providers/R2.
   - Scale by adding replicas if queue depth grows; `WORKER_CONCURRENCY` controls in-process parallelism per replica, and the `FOR UPDATE SKIP LOCKED` claim query makes multiple replicas safe to run simultaneously.

6. **The frontend**
   - Deploy the Next.js client to Vercel.
   - Set `NEXT_PUBLIC_API_URL` to the Railway domain from step 5, and `CLIENT_ORIGIN` on the API side to the Vercel domain, so CORS allows it.

7. **DNS**
   - Point `api.aradgpt.com` at Railway, `aradgpt.com` at Vercel, `files.aradgpt.com` at the R2 bucket, via CNAME records at your registrar or Cloudflare DNS.

Total: no server to patch, autoscaling on the API and DB, TLS handled for you. This is the path to take for a real launch.

### Path B — Self-hosted (Docker on your own VM)

For full control (compliance requirements, on-prem, cost at very large scale):

```bash
# On a fresh Ubuntu VM with Docker + Docker Compose installed
git clone <your-repo-url> arad-gpt
cd arad-gpt/arad-gpt-backend
cp .env.example .env   # fill in real values — DATABASE_URL now points at the compose postgres service
docker compose up -d --build
psql "$DATABASE_URL" -f db/schema.sql
```

Put Caddy or nginx in front for TLS termination:

```
api.aradgpt.com {
  reverse_proxy localhost:8080
}
```

Caddy issues and renews the Let's Encrypt certificate automatically. Point your DNS A record at the VM's IP.

For anything beyond a single VM, move Postgres and Redis to managed services (even self-hosting the API, use RDS/Supabase for the database) — running your own Postgres in production is the part that actually costs engineering time later.

### CI/CD

`.github/workflows/ci.yml` runs typecheck + build on every PR, and deploys to Railway automatically on merge to `main` via `RAILWAY_TOKEN` (add it under repo Settings → Secrets). Swap the deploy step for `flyctl deploy` or Render's deploy hook if you pick a different host — the build/typecheck steps stay the same.

### Health check

`GET /health` returns `{ status: "ok", db: "connected" }` — point your host's health check and any uptime monitor at this route.

## Environment variables

See `.env.example` for the full list. Nothing in this server should ever run without every one of these set — `src/config/env.ts` validates them at boot and exits immediately with a clear message if any are missing, rather than failing confusingly later.

## Admin accounts: free premium + gifting

- **Free premium for admins**: every metered action (chat turns, image/video/audio generation) routes through `chargeCreditsForUser`, which checks `users.is_admin` fresh from the database before charging anything. If the caller is an admin, the charge is skipped entirely — on *any* workspace, not just one they own — and a zero-cost line is still written to `credit_ledger` so usage stays visible in reporting.
- **Making the first admin**: there's deliberately no API route to promote yourself to admin — that would be a privilege-escalation hole. After you sign up once, promote yourself directly in the database:
  ```sql
  update users set is_admin = true where email = 'you@yourdomain.com';
  ```
- **Gifting premium to any user** (by email): as an admin, call:
  ```bash
  curl -X POST https://api.aradgpt.com/api/admin/grant-premium \
    -H "Authorization: Bearer $ADMIN_JWT" \
    -H "Content-Type: application/json" \
    -d '{"email":"friend@example.com","plan":"studio","note":"beta tester"}'
  ```
  This finds (or creates) the recipient's personal workspace, activates the plan, grants the plan's credit bonus, and logs the gift in `premium_grants` for an audit trail. `POST /api/admin/revoke-premium` reverses it; `GET /api/admin/grants` lists gift history.

## Google sign-in

Google auth is configured through Supabase, not custom backend code:

1. **Google Cloud Console** → APIs & Services → Credentials → create an OAuth Client ID (Web application). Add this authorized redirect URI:
   `https://YOUR_PROJECT.supabase.co/auth/v1/callback`
2. **Supabase Dashboard** → Authentication → Providers → Google → paste the Client ID and Secret → Enable.
3. **Frontend** (any page, e.g. a "Continue with Google" button):
   ```ts
   import { createClient } from '@supabase/supabase-js';
   const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

   await supabase.auth.signInWithOAuth({
     provider: 'google',
     options: { redirectTo: 'https://aradgpt.com/auth/callback' },
   });
   ```
4. On first login, Supabase creates the row in `auth.users`; the `on_auth_user_created` trigger in `db/schema.sql` copies it into `public.users` automatically, so this backend sees the user immediately without any extra sync code.
5. Right after the frontend gets a session back, call `POST /api/me/bootstrap` once — it's idempotent and creates the user's first workspace (200 starter credits) if they don't have one yet. Email/password and GitHub/Apple sign-in (if you enable them the same way in Supabase) all flow through this same trigger + bootstrap call, so nothing provider-specific lives in this codebase.

## Generation worker

Lives at `backend/src/worker`, built and typechecked as part of the same `npm run build` as the API (it's the same TypeScript project, just a second entrypoint) — run it with `npm run worker:dev` locally or as its own container via `Dockerfile.worker` in production.

- **Queue choice: Postgres polling, not Redis/SQS.** The worker claims one `queued` row at a time with `UPDATE ... WHERE id = (SELECT ... FOR UPDATE SKIP LOCKED LIMIT 1)`. The `generations` table is already the durable source of truth (the API writes it synchronously), so a second queue would just be a second place for state to drift. `SKIP LOCKED` makes it safe to run multiple worker replicas concurrently — each claims a different row. A `claimed_at` lease (15 minutes) lets the worker also pick back up jobs whose worker crashed mid-run, without double-processing ones still genuinely in flight. Tune `WORKER_POLL_INTERVAL_MS` and `WORKER_CONCURRENCY` in `.env`; `WORKER_MAX_ATTEMPTS` caps retries before a job is marked `failed` for good.
- **Providers**: `backend/src/worker/providers/{image,video,audio}.provider.ts`, one file per kind, all behind the same `GenerationProvider` interface (`generate(job) -> { bytes, contentType, filename }`) so swapping vendors never touches the queue/claim logic.
  - Image → any OpenAI Images-API-compatible endpoint (`IMAGE_GEN_BASE_URL`, default `api.openai.com/v1`), using `/images/edits` when reference files are present and `/images/generations` otherwise.
  - Video → Replicate's generic prediction API (`VIDEO_GEN_BASE_URL`, `VIDEO_GEN_MODEL_VERSION`) — works with any model published there without code changes, just swap the version id.
  - Audio → any OpenAI Audio-API-compatible `/audio/speech` endpoint. Text-to-speech only for now; voice cloning is a separate, explicit-consent flow left for a future provider file.
- **Character Consistency Engine wiring**: if a job has an `identity_lock_id` but no explicit `reference_file_ids`, the worker pulls the lock's own reference images from `identity_locks` and passes them to the provider automatically (as an edit base image for image jobs, as a seed frame for video jobs) — this is what makes a locked character stay consistent across generations without the caller re-attaching references every time.
- **Result handling**: on success, the worker uploads bytes straight to R2 via a new `uploadBuffer` helper in `storage.service.ts` (server-side `PutObjectCommand`, distinct from the client-facing presigned-URL flow), inserts a `files` row, and sets `generations.status = 'completed'` + `result_file_id`. On a provider error it deems non-retryable (bad prompt, content policy — 400/422 responses) it fails the job immediately; on anything else it requeues up to `WORKER_MAX_ATTEMPTS` times.
- Nothing here needs `IMAGE_GEN_API_KEY` etc. set on the **API** service — those only matter to the worker.

## What's not in this repo yet

- Realtime push for generation status (Supabase Realtime on the `generations` table is the natural fit given the stack already in use — currently the frontend polls).
- Voice cloning (explicitly out of scope for the MVP audio provider — needs its own consent-gated flow).
- The remaining feature modules (Document AI, Study Hub, Business Hub, Dev Studio, Automation, Marketplace, personas UI) and cross-cutting UX (command palette, universal search, split workspace) — see the top-level `README.md` and `arad-gpt-remaining-work-prompt.md` for the full backlog.
