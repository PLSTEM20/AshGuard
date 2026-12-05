# AshGuard

**Watch the ash. Protect the forest.**

AshGuard is a full-stack community science and professional response workspace for monitoring ash trees and the emerald ash borer (EAB). It connects community observations to a qualified environmental organization and carries one case through the whole loop:

**scan → preliminary AI screening → report → professional triage → inspection → finding / action → monitoring**

The app was built around a West Metro Minneapolis pilot workspace. All included trees, reports, people, and organizations are demonstration records.

---

## Quick start

Requirements:

- Node.js **22.13 or newer** (the server uses the unflagged built-in `node:sqlite` module)
- npm

```bash
npm install
npm run dev
```

Open **http://127.0.0.1:5173**.

`npm run dev` starts both processes:

| Service | URL | Notes |
| --- | --- | --- |
| Vite web app | http://127.0.0.1:5173 | Proxies `/api` and `/uploads` to the API |
| Express API | http://127.0.0.1:8787 | SQLite, authentication, uploads, AI screening |

The database is created and seeded automatically the first time the API starts. It lives at `data/ashguard.db`; uploaded photos live in `data/uploads/`.

### Production build

```bash
npm run build
npm start
```

The Express server serves the built front end from `dist/` and the API from the same origin. Set `PORT` if you do not want port `8787`.

### Deploy the front end to Cloudflare Pages

Cloudflare Pages can host the static React build, **not the Express + SQLite API**. The database and uploaded photos need a persistent Node environment, so the API must run on a separate host (Render, Railway, Fly.io, a VPS, and similar). Pages Functions in `functions/` proxy `/api/*` and `/uploads/*` to that API, which keeps browser requests same-origin and avoids exposing a second URL to users.

#### 1. Deploy the API first

Deploy this repository to a Node 22.13+ host and give it:

- a **persistent disk** mounted at the project's `data/` directory (the SQLite database and uploads live there);
- HTTPS;
- `COOKIE_SECURE=true` so the session cookie is `Secure`;
- optionally `AI_API_KEY` (without it, screening stays in clearly labeled demo mode);
- the host's port through `PORT` (most hosts provide this automatically);
- start command `npm start` and health check `GET /api/health`.

The API host does not need to serve the front end, but leaving `npm run build` in its deploy pipeline is harmless.

#### 2. Create the Pages project

Connect the same repository in the Cloudflare dashboard and use:

| Setting | Value |
| --- | --- |
| Framework preset | Vite (or None) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Node version | `22.23.5` (also set in `.nvmrc`) |
| Environment variable | `API_ORIGIN=https://your-api-host.example.com` |

Set `API_ORIGIN` for **both Production and Preview**. It must be an HTTPS origin with no path. The only exception is a local `http://127.0.0.1:8787` API during development.

#### 3. Or deploy from the CLI

```bash
npx wrangler login
npm run pages:deploy
```

The project name is `ashguard`, from `wrangler.toml`. Add the `API_ORIGIN` variable in **Workers & Pages → your project → Settings → Environment variables** before using the deployment.

#### Local Pages preview

Keep the API running in one terminal, then start Wrangler in another:

```bash
npm run dev:server
npm run pages:dev
```

Open **http://127.0.0.1:8788**. The local proxy reads `API_ORIGIN` from `.dev.vars`; `.dev.vars.example` is the template.

#### How the Pages configuration works

| File | Purpose |
| --- | --- |
| `wrangler.toml` | Pages project name, compatibility date, and `dist` output |
| `functions/api/[[path]].js` | Proxies `/api/*`, including methods, bodies, query strings, and cookies |
| `functions/uploads/[[path]].js` | Proxies authenticated photo requests, including binary responses |
| `functions/_lib/proxy.js` | Shared proxy logic and `API_ORIGIN` validation |
| `public/_routes.json` | Invokes Functions only for `/api/*` and `/uploads/*`; static assets stay on Pages' unlimited path |
| `public/_headers` | CSP and the same security headers used by the Express server |

Because the proxy is same-origin, the API's `Set-Cookie` response is stored on the Pages hostname and sent back through `/api` on later requests. Deep links are handled by Pages' built-in SPA fallback (there is no top-level `404.html`), so no `_redirects` rewrite is needed. If `API_ORIGIN` is missing or unreachable, the proxy returns a JSON error instead of silently showing stale data.

### Reset the demo data

```bash
npm run seed
```

This is destructive: it clears the local AshGuard tables and reseeds the demonstration workspace.

---

## Demo accounts

### Community

| Name | Email | Password | Notes |
| --- | --- | --- | --- |
| Maya Chen | `maya@ashguard.app` | `AshGuard123!` | Northfield High Green Club; primary demo account |
| Jordan Alvarez | `jordan@ashguard.app` | `AshGuard123!` | Northfield team member |
| Priya Patel | `priya@ashguard.app` | `AshGuard123!` | Riverbend Eco Club |
| Sam Okafor | `sam@ashguard.app` | `AshGuard123!` | Riverbend team member |

### Professional

| Name | Email | Password | Role |
| --- | --- | --- | --- |
| Dr. Elena Reyes | `elena@hennepinforest.org` | `AshGuardPro123!` | Organization administrator, certified |
| Marcus Hill | `marcus@hennepinforest.org` | `AshGuardPro123!` | Field inspector, certified |
| Ada Nwosu | `ada@cedarvalleycd.org` | `AshGuardPro123!` | Cedar Valley admin; that organization is not accepting reports |

The demonstration professional invite code for **Hennepin Urban Forest Alliance** is:

```text
ASH-PRO-2026
```

Optional community team codes shown in the profile demo: `NORTHFIELD`, `RIVERBEND`, `CEDARCREEK`.

Leaving the team code blank while saving a profile keeps the current team.

---

## What works

### Community workspace

- Email/password account creation and sign-in, persistent 30-day sessions
- Home dashboard with tree counts, missions, badges, streak, reports, and a demo-data pilot snapshot
- Interactive Leaflet map with status filters, privacy-aware markers, and tree detail
- Scan flow: camera capture (with explicit permission prompt and upload fallback), demo sample photo, AI screening, risk explanation, save-only or send-for-review
- Tree profiles with observation history, report tracker, professional findings, following, and status expressions
- My Trees with registered and followed trees, plus personal report history
- Notifications with individual and mark-all-read actions
- Rewards: points ledger, missions, badges, streak, school/team leaderboards, challenges
- Biodiversity restoration: native plantings, invasive-species reports, growth checks, and event registration
- Profile editing, password change, notification preferences, and team membership

### Professional workspace

Parts of the professional workspace are protected by role and organization membership.

- Dashboard with organization queue, priority trees, upcoming inspections, activity, team roster, and weekly chart
- Report inbox with status/priority/search filtering and assignment
- Report detail with reporter and reporter team, photos, preliminary AI output, prior observations, timeline, public/internal notes, triage, and status history
- Inspection scheduling, rescheduling, completion, and completed-record edits
- Tree map with exact locations for covered trees and a dashed service-area radius
- Tree directory and professional tree profiles, including restricted-property coordinates and photos
- Inspection management with scheduled/completed views
- Closed-case report history and outcomes
- Organization settings for admins only: profile, service area, center, radius, contact details, and report intake

### Required report statuses

1. New Report
2. Pending Review
3. Inspection Needed
4. Under Investigation
5. Confirmed EAB
6. Action Taken
7. Resolved / Monitoring

Every change is appended to the report timeline. Reporter notifications are created for status changes, scheduled/rescheduled inspections, public notes, and outcomes.

---

## Safety, privacy, and honesty rules

These are product rules, not just copy:

### EAB confirmation requires a certified professional

- Community accounts cannot confirm EAB or edit professional findings.
- Non-certified professional accounts receive **403** if they try to set `Confirmed EAB` or complete an inspection with an EAB confirmation.
- Confirmation is recorded with the confirming professional and timestamp.

### Preliminary AI, never a diagnosis

- Without an AI key, AshGuard runs in **clearly labeled demonstration mode**. Sample results include a prominent notice that they are **not real analysis of the uploaded photo**.
- With `AI_API_KEY`, screening runs **server-side only**. The browser never receives the key.
- Live AI output still carries a disclaimer: preliminary visual screening only, not a diagnosis, and a qualified professional must inspect.
- If a configured live provider fails, the server returns a visibly labeled demonstration fallback rather than pretending the call succeeded.
- Seeded analysis records are marked as demonstration/sample output.

### Honest report delivery

Reports are routed by the tree's coordinates and each organization's service radius. The submission response includes:

```json
{
  "delivery": {
    "delivered": true,
    "organizationName": "Hennepin Urban Forest Alliance",
    "message": "Delivered to Hennepin Urban Forest Alliance."
  }
}
```

If no participating organization covers the tree:

- the report is still saved to the community record;
- `delivered` is `false`;
- `deliveryStatus` is `undelivered`;
- the timeline and notification explicitly say it was **not delivered** for professional review;
- it never appears in a professional inbox;
- the UI never claims professional delivery.

### Location and photo privacy

- Restricted trees (for example, private yards without land access) show approximate positions to other community members.
- Exact coordinates and exact site labels are available to the owner and to professionals in the covering organization.
- Observation photos and notes on restricted trees are hidden from other community members.
- Uploaded photos require authentication and are checked against tree privacy before being served.
- Camera access is requested only after an explicit user action. Geolocation is opt-in. Both have manual/upload fallbacks.
- The app supplies security headers and limits photo uploads to JPEG/PNG/WebP, 12 MB, with image-signature validation.

### Rewards are for verified or useful participation

Community members earn points for concrete, useful actions such as registering a tree, adding a useful photo, revisiting a tree, planting native trees, or attending a restoration event. A report itself does **not** earn points. The **professional review** award (+25) is issued once, only after a professional moves the report into a reviewed state.

### Tree presentations and map colors

| State | Map color | Expression |
| --- | --- | --- |
| Clear | Green | Happy |
| Monitor | Yellow | Worried |
| Warning | Orange | Worried |
| Professional attention | Red | Alert |

Confirmed EAB is presented as a professional confirmation and always uses the priority/alert presentation.

### Drone integration

Drone capture is **not implemented**. The configuration and architecture describe aerial canopy surveys as planned so the records can support future drone imagery. No fake drone controls or results are exposed.

---

## Architecture

```text
ashguard/
├─ server/
│  ├─ index.js       Express API, auth routes, uploads, community/pro routes
│  ├─ db.js          node:sqlite schema, WAL mode, paths
│  ├─ seed.js        deterministic demonstration workspace
│  ├─ domain.js      serializers, privacy, routing, rewards, status/domain rules
│  ├─ auth.js        scrypt passwords, hashed sessions, role guards
│  └─ ai.js          demo generator and optional live vision provider
├─ src/
│  ├─ pages/         community pages and pages/pro/*
│  ├─ components/    map, camera, report tracker, shells, cards, modals
│  ├─ context/       auth, runtime config, toasts
│  ├─ lib/           API helper, status metadata, formatting
│  └─ styles/        tokens, base, community pages, professional workspace
├─ scripts/
│  └─ api-test.js    isolated end-to-end HTTP test
├─ functions/
│  ├─ _lib/proxy.js  same-origin Cloudflare Pages proxy
│  ├─ api/           /api/* → API_ORIGIN
│  └─ uploads/       /uploads/* → API_ORIGIN
├─ public/
│  ├─ _headers       Pages security headers and asset caching
│  ├─ _routes.json   limits Pages Functions to API routes
│  └─ seed/          demo photos and photo credits
├─ wrangler.toml     Cloudflare Pages configuration
├─ data/             SQLite database and authenticated uploads (gitignored)
└─ dist/             production front end (generated)
```

### Stack

- **Server:** Node.js, Express 4, `node:sqlite` (`DatabaseSync`), Multer, Node `scrypt`
- **Client:** React 19, TypeScript, Vite, React Router 7, Leaflet, Lucide
- **Fonts:** self-hosted Fontsource DM Sans + Fraunces (no runtime font CDN)
- **Data:** SQLite in WAL mode with foreign keys
- **Maps:** illustrated offline vector basemap by default, with optional OpenStreetMap tiles

### Authentication model

- Passwords are salted and hashed with `scrypt`.
- Session tokens are random 256-bit values; only their SHA-256 hashes are stored.
- Sessions last 30 days and use an `HttpOnly`, `SameSite=Lax` cookie. Set `COOKIE_SECURE=true` when serving over HTTPS.
- Changing a password invalidates the account's other sessions.
- The API checks authentication and role/organization membership on every protected route. Client-side route guards are convenience only.

### Server-side AI

`POST /api/ai/analyze`

- Requires authentication and an owned uploaded photo.
- Stores the result in `analyses` with its mode and notes.
- Rate-limited per user.
- Demo mode derives deterministic sample output from image bytes; it does not describe the actual photo.
- Live mode sends the image to an OpenAI-compatible chat-completions endpoint configured through environment variables.

No AI API key is present in the client bundle or any `VITE_*` variable.

---

## Configuration

Copy `.env.example` to `.env` if you want to override defaults.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8787` | API / production web port |
| `DATABASE_PATH` | `data/ashguard.db` | Alternate SQLite file; relative paths resolve from the project root |
| `COOKIE_SECURE` | `false` | Set to `true` behind HTTPS |
| `GEMINI_API_KEY` | unset | Enables server-side Google Gemini image screening; takes precedence over `AI_API_KEY` |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Gemini vision model name |
| `AI_API_KEY` | unset | Enables live screening through an OpenAI-compatible provider when Gemini is not configured |
| `AI_BASE_URL` | `https://api.openai.com/v1` | OpenAI-compatible endpoint |
| `AI_MODEL` | `gpt-4.1-mini` | Vision model name |
| `APP_ORIGIN` | `http://localhost:5173` | Reference origin for local runs |

Without either `GEMINI_API_KEY` or `AI_API_KEY`, the app deliberately stays in demo mode. Keep provider keys in server-side environment variables, never in the browser bundle.

### Vercel SQL and Blob

The Vercel deployment uses Neon through `POSTGRES_URL` for application data and private Vercel Blob storage through `BLOB_READ_WRITE_TOKEN` for uploaded photos. `database/schema.postgres.sql` is the schema for a new Neon database; existing databases should apply the ordered files in `database/migrations/`. Gemini screening is optional and uses the server-side `GEMINI_API_KEY`; without it, image analysis stays in clearly labeled demo mode.

Copy the variables from `.env.vercel.example` into Vercel's project environment settings. The Vercel deployment is cloud-backed and fails closed if `POSTGRES_URL` is missing; local SQLite/disk storage remains available only when running the app outside Vercel.

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the API watcher and Vite together |
| `npm run dev:server` | Starts only the API with `node --watch` |
| `npm run dev:web` | Starts only Vite |
| `npm run build` | Type-checks (`tsc -b`) and builds the front end |
| `npm start` | Starts the production API and serves `dist/` if present |
| `npm run pages:dev` | Builds and serves `dist/` with Pages Functions at http://127.0.0.1:8788 |
| `npm run pages:deploy` | Builds and deploys to Cloudflare Pages with Wrangler |
| `npm run seed` | Resets and reseeds the local demonstration database |
| `npm run test:api` | Runs the isolated end-to-end API test |

### API integration test

```bash
npm run test:api
```

The test:

1. creates a temporary SQLite database outside the project;
2. starts the real server on port `19087` (override with `ASHGUARD_TEST_PORT`);
3. logs in as community and professional demo accounts;
4. verifies demo-mode AI disclosure and runtime configuration;
5. uploads a real demo photo and exercises protected photo access;
6. checks restricted-tree coordinate, label, photo, and note privacy;
7. submits a delivered report and an off-coverage undelivered report;
8. verifies professional inbox isolation, triage, notes, scheduling, completion, and EAB confirmation;
9. verifies the one-time +25 review reward, history, and certification guard;
10. verifies organization-admin permissions; and
11. removes the temporary database and uploaded test photo.

It does not touch `data/ashguard.db`.

---

## API overview

All routes return JSON. Authentication is cookie-based.

| Area | Representative routes |
| --- | --- |
| Config / health | `GET /api/config`, `GET /api/health` |
| Auth | `POST /api/auth/register`, `POST /api/auth/register-professional`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/profile`, `POST /api/auth/password` |
| Trees | `GET /api/trees`, `GET /api/trees/:id`, `POST /api/trees`, `POST /api/trees/:id/observations`, `POST /api/trees/:id/follow` |
| Photos / AI | `POST /api/uploads`, `GET /uploads/:filename`, `POST /api/ai/analyze` |
| Reports | `POST /api/reports`, `GET /api/reports/mine`, `GET /api/reports/:id` |
| Community | `GET /api/dashboard/community`, `GET /api/my/trees`, `GET /api/notifications`, `GET /api/rewards`, `GET /api/restoration` |
| Restoration | `POST /api/restoration/reports`, `POST /api/restoration/sites/:id/observations`, `POST /api/restoration/events/:id/join` |
| Professional | `GET /api/pro/dashboard`, `GET /api/pro/reports`, `GET/PATCH /api/pro/reports/:id`, `POST /api/pro/reports/:id/notes`, `POST /api/pro/reports/:id/inspections` |
| Inspections | `GET /api/pro/inspections`, `PATCH /api/pro/inspections/:id` |
| Pro trees / history | `GET /api/pro/trees`, `GET /api/pro/history` |
| Organization | `GET /api/pro/organization`, `PATCH /api/pro/organization` |

Private-property reports, photos, and organization records are filtered server-side. UI hiding is not treated as authorization.

---

## Demo data and limitations

- All included people, trees, reports, teams, and organizations are synthetic demonstration records.
- Seeded AI analyses are sample output. The live scan screen labels demo-mode results even when you upload a real photo.
- The app has no email or SMS delivery. Notifications are in-app only.
- SQLite is appropriate for a single-server pilot. A multi-instance deployment would need a shared database and object storage.
- Cloudflare Pages hosts only the front end. It requires a separately hosted Node API with persistent storage; Pages Functions proxy to it and do not make the Express server serverless.
- Drone integration is planned architecture only.
- The production bundle triggers Vite's >500 kB chunk warning because Leaflet and the application shell are bundled together. It is a size warning, not a build error.
- Demo photo credits are in `public/seed/credits.json`.

## License / attribution

This is a demonstration project. Review photo and map attribution requirements before using it in a public deployment. The default illustrated basemap is bundled locally; OpenStreetMap tiles are optional and require normal OSM attribution.
