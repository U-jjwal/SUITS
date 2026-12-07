# SUITS

React + Express legal-information and advocate-discovery MVP for India. The homepage reuses the original justice statue and visual identity. The application supports Hindi and English, guest issue finding, draft guides, printable checklists, enrolment-approved advocate discovery, accounts and consultation requests.

## Run

Use **Node 24 LTS** (`nvm use` reads `.nvmrc`) and **MongoDB 7 or newer**, locally or on MongoDB Atlas.

```sh
npm install
cp backend/.env.example backend/.env
docker compose up -d mongodb
npm run dev
```

Open http://localhost:5173. Vite proxies `/api` to Express on port 3000. Docker Compose provides a persistent local MongoDB on `127.0.0.1:27017`. If MongoDB is already running, skip the Docker command. For Atlas, set `MONGODB_URI` in `backend/.env` to your cluster connection string with a database name, then run the app without Docker. Never commit a real connection string.

The backend connects to MongoDB and initializes collections/indexes before accepting requests. The local Compose service is intended for development and only binds to loopback. No seeded advocates or invented testimonials are shown.

```sh
npm run build
npm start
```

This serves the built frontend and API at http://localhost:3000. For browser requests in this mode, set `APP_ORIGIN=http://localhost:3000` in `backend/.env`. Copy `backend/.env.example` to `backend/.env` to configure it. Guide drafts are visible in development/test; `NODE_ENV=production` hides all guides without approved status, reviewer and review date.

## Structure

- `frontend/src/app`: routing, account/language context and shared page shell.
- `frontend/src/pages`: home, issue finder, guides, directory, dashboard and information pages.
- `frontend/src/features`: authentication, data loading and deterministic triage.
- `frontend/src/components`, `services`, `locales`, `styles`: shared UI, API client, error translations and responsive styles.
- `backend/src/modules`: authentication/session, directory, requests, administrative verification and content controllers.
- `backend/src/database`: MongoDB connection pool, collection validation, indexes and atomic numeric-ID counters.
- `backend/src/repositories`: MongoDB user and consultation-request queries, joins and conditional state transitions.
- `backend/src/config`, `middleware`, `content`: environment, request safeguards and bilingual content.
- `backend/tests`, `frontend/tests`: integration, triage and browser checks.

`server.js` remains a compatibility launcher for the former repository entrypoint. The old static HTML and DOM scripts have been replaced.

## Environment and database

| Variable            | Purpose                                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| `PORT`              | Express port, default 3000                                                                             |
| `APP_ORIGIN`        | Exact browser origin allowed for mutations; default http://localhost:5173; required in production      |
| `MONGODB_URI`       | Default `mongodb://127.0.0.1:27017/suits`; set an authenticated Atlas or self-hosted URI in production |
| `MONGODB_DB_NAME`   | Optional database override; otherwise uses the database name in the URI                                |
| `SUITS_DATA_DIR`    | Directory for the development signing secret only; application records live in MongoDB                 |
| `JWT_SECRET`        | Required in production; use a long random secret                                                       |
| `SUITS_ADMIN_TOKEN` | Separate private operator credential; never expose in frontend code                                    |
| `NODE_ENV`          | Set to `production` only with HTTPS and completed launch checks                                        |

MongoDB stores `users`, `requests` and `counters`. Users have unique case-insensitive email addresses; requests have client/lawyer indexes. Atomic numeric counters retain the API's numeric `id` fields, and request joins return the existing response shape. Password hashing remains scrypt. Authentication, approvals and requests use asynchronous database operations. Health checks ping MongoDB, and shutdown closes its connection pool.

No old database file was present in this checkout, so no account data was imported. Existing SQLite files, if you have them elsewhere, are not read or deleted by this version. Back them up and explicitly migrate their records before switching a populated installation; numeric IDs, relationships, password hashes/salts and counters must be preserved together. Sign in again after this upgrade: sessions now require a MongoDB-specific audience, so old SQLite sessions cannot attach to newly allocated account IDs. Rotate the signing secret whenever switching to an unrelated database.

The Docker volume `suits_mongodb` preserves local data across restarts. `docker compose stop` stops the service without deleting its data. For production, use authenticated MongoDB with TLS and configured backups; the local Compose service is not a production deployment.

## API

Preserved routes: `POST /api/register`, `/api/login`, `/api/logout`; `GET /api/me`, `/api/lawyers`, `/api/requests`; `POST /api/requests`; `PATCH /api/requests/:id`; `GET /api/admin/lawyers/pending`; `POST /api/admin/lawyers/:id/approve`.

Added: `GET /api/health`, `/api/categories`, `/api/guides`, `/api/guides/:id`.

Errors use `{ "error": "message" }`. API responses are not cached. Authentication is rate-limited. Browser mutations enforce the configured origin and JSON content type. Production session cookies require HTTPS. The administrator API requires `x-admin-token` and is intended for trusted operator tooling, not a browser interface. Approve only after independently checking enrolment; an admin click is not an automated registry check.

## Content and privacy

The three guides are **draft preparation content, awaiting advocate review**. Official links are reference resources and do not imply endorsement. To publish a guide after actual review, update its content record with `status: "approved"`, the real `reviewer` and `reviewedAt` date. Production excludes drafts on both list and detail endpoints.

Issue Finder selections stay in page memory. Language preference is browser-local; checklist progress is saved locally only when opted in. Requests persist a short summary for the selected advocate. Never enter real confidential information in a development database. This version does not implement account deletion, encrypted document storage, payments, OTP, AI, case tracking or booking slots. A request is not a confirmed appointment.

Before public launch: obtain specialist Rule 36 review, approve content/translations, establish the grievance/deletion/retention process, configure HTTPS and protected database storage/backups, and perform privacy/security review. Use TLS, authenticated MongoDB access and encrypted storage/backups in any real deployment. No public deployment has been performed.

## Tests

```sh
npm run build
npm test
npm run test:e2e
```

API and browser tests start real, isolated temporary MongoDB processes with `mongodb-memory-server-core`; they do not connect to your configured application database. The first run downloads a MongoDB test binary to the OS temporary directory (`suits-mongodb-binaries`); later runs reuse it. Set `MONGOMS_DOWNLOAD_DIR` or `MONGOMS_VERSION` to customize test binary caching/version. Browser tests use a test-only administrator credential. They use `/usr/bin/chromium` if installed, or a Playwright-managed browser; set `CHROME_PATH` for another installation. If neither is available, run `npx playwright install chromium` first. Screenshots are saved under `frontend/test-results/` and ignored by Git.

Coverage includes registration/verification/request transitions, concurrent ID allocation, unique emails, MongoDB schema validation, reconnect persistence, cross-user denial, malformed/oversized requests, cross-origin rejection, expired tokens, throttling, production content exclusion, direct page routes, guest triage, checklist saving/clearing, print invocation, responsive widths, Hindi, dialog keyboard behavior and API failures.

See [RESEARCH.md](RESEARCH.md) for the blueprint evidence review and unresolved claims.

### AI conversation memory and legal references

Signed-in advisor chats are stored in MongoDB `ai_sessions`, scoped to the authenticated user. Opening the advisor restores the most recently updated chat across devices; saved chats can also be selected explicitly. Guest chats are not persisted. Resumed requests use server-owned history, including complete saved assistant advice, instead of trusting browser history. Full saved history is sent to Groq; model context limits still apply, and provider errors use the existing fallback.

`backend/src/content/legal_rag.json` contains curated topic chunks with statutory citations, official source URLs and review dates. Retrieval weights the current question above recent user context and injects relevant references into the advisor system prompt. No-match prompts explicitly require clarification instead of unsupported statutory claims. This is a versioned reference snapshot, not live legal research; review sources and applicable state rules when updating it. RAG guides generation but cannot guarantee model correctness.

Validation: `node --test backend/tests/*.test.js`, `npm --prefix frontend test`, and `npm run build`. MongoDB integration tests need permission to bind local ports.
