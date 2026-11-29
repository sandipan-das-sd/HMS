# HMS 360 — Hospital Admin Dashboard (Full Stack)

A multi-tenant hospital admin dashboard: a **plain Node.js (Express) + PostgreSQL** API and a **React (Vite)** frontend, built from the HMS 360 Figma design.

Everything is plain **JavaScript**: no TypeScript, no ORM and no build step on the backend. The database is accessed with the official `pg` driver and hand-written, parameterised SQL. The tables are defined in one readable file, [`backend/src/db/schema.sql`](backend/src/db/schema.sql).

| | URL |
|---|---|
| Frontend | https://hms.sandipandas.website |
| API | https://hms-api.sandipandas.website/api/v1 |
| Swagger docs | https://hms-api.sandipandas.website/api/docs |

**Demo logins** (password `Admin@123`):

| Hospital | Email |
|---|---|
| CityCare Multispeciality Hospital, Kolkata | `admin@citycare.com` |
| Sunrise General Hospital, Bengaluru | `admin@sunrise.com` |

![Dashboard](docs/screenshots/02-dashboard.png)

---

## Contents
- [Tech stack](#tech-stack)
- [Quick start (Docker)](#quick-start-docker)
- [Local development](#local-development)
- [Environment variables](#environment-variables)
- [API](#api)
- [Data isolation](#data-isolation)
- [Tests](#tests)
- [Deployment](#deployment-hmssandipandaswebsite)
- [Project structure](#project-structure)
- [Decisions & what I'd improve](#decisions--what-id-improve)
- [Screenshots](#screenshots)

## Tech stack

| Layer | Choice |
|---|---|
| API | **Node.js 22 + Express 5**, `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, Swagger UI |
| Database | **PostgreSQL 16** via the `pg` driver with raw, parameterised SQL. Schema in a single `schema.sql`; no ORM, no migration tool |
| Frontend | **React 18** + Vite 6 (JSX), TanStack Query, React Router, Tailwind CSS 4, **Recharts** |
| Tests | Jest (47 unit tests) + an end-to-end smoke script (34 HTTP checks) |
| Ops | Docker multi-stage images, Docker Compose, Caddy (automatic HTTPS), GitHub Actions CI |

## Quick start (Docker)

```bash
git clone <repo-url> hms-dashboard && cd hms-dashboard
docker compose up --build
```

| Service | URL |
|---|---|
| Web | http://localhost:8080 |
| API | http://localhost:3000/api/v1 |
| Swagger | http://localhost:3000/api/docs |

On first start the API container runs `schema.sql`, which creates the tables (safe to re-run), and seeds the demo data. Seeding is skipped if the database already has data.

## Local development

Requirements: Node 20+, PostgreSQL 14+ (or `docker compose up db`).

```bash
# 1. Database
docker compose up -d db

# 2. API
cd backend
cp .env.example .env            # adjust DATABASE_URL if needed
npm install
npm run db:init                 # create tables from src/db/schema.sql
npm run db:seed                 # 2 hospitals of demo data (wipes and reseeds)
npm run dev                     # http://localhost:3000/api/v1, docs at /api/docs

# 3. Web (new terminal)
cd frontend
cp .env.example .env            # VITE_API_URL=http://localhost:3000/api/v1
npm install
npm run dev                     # http://localhost:5173
```

Useful scripts (backend):

| Script | What it does |
|---|---|
| `npm run dev` | Start with auto-reload (nodemon) |
| `npm start` | Start (production) |
| `npm run db:init` | Create tables and indexes from `src/db/schema.sql` (idempotent) |
| `npm run db:seed` | Wipe and reseed demo data |
| `npm run db:setup` | `db:init` + `db:seed` |
| `npm test` | Unit tests |
| `../scripts/smoke-test.sh` | 34 live HTTP checks: auth, isolation, validation (needs a running, seeded API) |

You can also create the tables directly with `psql "$DATABASE_URL" -f backend/src/db/schema.sql`.

## Environment variables

**backend/.env** (see `backend/.env.example`)

| Var | Default | Notes |
|---|---|---|
| `DATABASE_URL` | — | PostgreSQL connection string |
| `JWT_SECRET` | — | Must be ≥ 32 chars when `NODE_ENV=production`; the API refuses to boot otherwise |
| `JWT_EXPIRES_IN` | `1d` | |
| `PORT` | `3000` | |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated allowed origins |
| `SUMMARY_CACHE_TTL_SECONDS` | `60` | Summary API cache; `0` disables it |
| `SEED_ADMIN_PASSWORD` | `Admin@123` | Password for seeded admins |
| `SEED_ON_START` | `true` | Docker only: seed an empty DB on boot |

**frontend/.env**: `VITE_API_URL` (baked in at build time).

**Production** (`.env.production.example`, copied to `.env` on the server): `WEB_DOMAIN`, `API_DOMAIN`, `ACME_EMAIL`, `POSTGRES_PASSWORD`, `JWT_SECRET`, …

## API

Base path `/api/v1`. Everything except `POST /auth/login` and `GET /health` needs `Authorization: Bearer <token>`.

Every data endpoint accepts `from` and `to` (`YYYY-MM-DD`, inclusive, UTC). The default is the last 30 days.

| Method | Endpoint | Returns |
|---|---|---|
| POST | `/auth/login` | JWT + admin profile (rate limited: 10/min) |
| GET | `/auth/me` | Current admin and hospital |
| GET | `/dashboard/summary` | Patients, appointments, doctors and transaction total, each with **% change vs the previous period of the same length** and a daily sparkline series. Cached. |
| GET | `/dashboard/patient-stats` | Day-wise **new vs old** patients |
| GET | `/dashboard/gender-split` | Male / female count, % and change |
| GET | `/dashboard/top-departments` (alias `/dashboard/topdepartments`) | Appointment count and revenue per department, plus totals |
| GET | `/appointments?page&limit&status` | Latest appointments, paginated, status filter |
| GET | `/doctors?page&limit&availability&departmentId` | Doctors with department, availability, shift and appointments in range |
| GET | `/dashboard/appointment-requests?limit` | Pending requests received in range (design widget) |
| GET | `/dashboard/patient-reports?limit` | Latest reports (design widget) |
| GET | `/dashboard/patient-records?limit` | Recently seen patients with diagnosis and last visit (design widget) |
| PATCH | `/appointments/:id/status` | Approve (`SCHEDULED`) or reject (`CANCELLED`) a pending request |
| GET | `/appointments/:id` | One appointment |
| GET | `/reports/:id/download` | Report download |
| GET | `/health` | Liveness + DB check |

### Metric definitions
- **New patient on a day:** someone whose **first appointment ever** (across all time, within the hospital) falls on that day. Everyone else seen that day is an **old** patient. A patient visiting on several days is new on the first day and old after that.
- **% change:** `(current − previous) / previous × 100`, rounded to 1 decimal. The previous period has the same number of days and ends the day before `from` (e.g. 25–31 May vs 18–24 May). If the previous value is 0, the result is `0` when the current value is also 0, otherwise `null` (the UI shows "New").
- **Patients:** distinct patients with ≥1 appointment in the period.
- **Appointments:** appointments scheduled in the period (all statuses).
- **Doctors:** distinct doctors with ≥1 appointment in the period (active doctors). The total roster count is returned as `doctors.total`.
- **Transactions:** net revenue, i.e. successful payments minus successful refunds created in the period.
- **Department revenue:** net transactions linked to that department's appointments in the period.

### Validation
Each of these returns `400` with a clear message:
- malformed or impossible dates (`2026-02-30`, `29-11-2026`)
- `from` after `to`, or a range longer than 366 days
- `page`/`limit` that is not a positive integer, or `limit > 100`
- an unknown `status`
- **any unknown query parameter**, e.g. `?hospitalId=2`

## Data isolation

An admin only ever sees their own hospital's data:

1. **The tenant comes from the token only.** The JWT carries `hospitalId`. The `requireAuth` middleware verifies the token, reloads the user and rejects it if the user is gone or the `hospitalId` no longer matches. Routes then use `req.user.hospitalId`, never the URL, query or body.
2. **Every SQL query is scoped.** Each query contains `WHERE hospital_id = $1` (and joined tables are filtered too), with `$1` bound to `req.user.hospitalId`. All values are passed as `$n` parameters, never concatenated into SQL, so there is no SQL injection.
3. **Lookups by id are scoped and return 404.** `GET /appointments/:id`, `PATCH …/status` and report downloads use `WHERE id = $1 AND hospital_id = $2`. Another hospital's id behaves exactly like a missing one (404 rather than 403), so its existence isn't confirmed. Updates are scoped the same way.
4. **Unknown params are rejected.** `?hospitalId=2` returns 400 instead of being silently ignored.
5. **The cache is tenant-keyed:** `summary:{hospitalId}:{from}:{to}`.
6. **The frontend clears its query cache** on login and logout, so one admin never sees another's cached widgets.

`test/hospital-isolation.test.js` runs every service against a fake database and asserts that **every** query has `hospital_id = $1` bound to the caller's hospital. `scripts/smoke-test.sh` checks the same thing over HTTP.

## Tests

```bash
cd backend && npm test
```

| Suite | Covers |
|---|---|
| `metrics.test.js` | % change (growth, decline, rounding, zero / null cases, money), previous-period maths, date validation |
| `patient-classification.test.js` | New vs old logic: first-ever visit, visits before the range, same-day duplicates, mixed days, empty days |
| `hospital-isolation.test.js` | 404 for other hospitals' appointment and report ids, no UPDATE on another hospital's request, every dashboard / list query scoped to `hospital_id = $1`, `?hospitalId=` rejected, tenant-keyed cache |
| `validation.test.js` | Defaults, integers, limits, enums, date format, unknown params, email normalisation |

Result: **47 passing**, and the unit tests need no database. `scripts/smoke-test.sh` runs 34 HTTP checks against a live API. CI runs both (`.github/workflows/ci.yml`).

## Deployment (hms.sandipandas.website)

One VPS with Docker; Caddy issues TLS certificates automatically.

1. **DNS:** add two **A records** pointing to the server IP:
   - `hms` → `<server-ip>`
   - `hms-api` → `<server-ip>`
2. **Server** (Ubuntu with Docker + the compose plugin installed), ports 80/443 open:
   ```bash
   git clone <repo-url> hms-dashboard && cd hms-dashboard
   cp .env.production.example .env
   # fill POSTGRES_PASSWORD, JWT_SECRET (openssl rand -base64 48), ACME_EMAIL
   docker compose -f docker-compose.prod.yml up -d --build
   ```
3. Open https://hms.sandipandas.website. The API is at https://hms-api.sandipandas.website/api/docs.

Update: `git pull && docker compose -f docker-compose.prod.yml up -d --build`.

Already running nginx on the host? Use `deploy/nginx-host.conf` with certbot instead of Caddy; the steps are in that file.

## Project structure

```
hms-dashboard/
├── backend/                         Node.js + Express API (plain JavaScript, no build step)
│   ├── src/
│   │   ├── server.js                starts the HTTP server (+ graceful shutdown)
│   │   ├── app.js                   Express app: helmet, CORS, JSON, routes, Swagger, error handler
│   │   ├── config/env.js            reads .env and fails fast on missing / weak config
│   │   ├── db/
│   │   │   ├── schema.sql           all tables, constraints and indexes
│   │   │   ├── pool.js              pg connection pool + query() / withTransaction()
│   │   │   ├── init.js              runs schema.sql            (npm run db:init)
│   │   │   └── seed.js              2 hospitals of demo data   (npm run db:seed)
│   │   ├── middleware/
│   │   │   ├── auth.js              requireAuth: verify JWT → req.user (with hospitalId)
│   │   │   ├── validate.js          query / body / :id validation, unknown params rejected
│   │   │   └── errorHandler.js      consistent JSON errors
│   │   ├── routes/                  auth, dashboard, appointments, doctors, reports, health
│   │   ├── services/                the SQL: dashboard, appointments, doctors, reports, auth
│   │   ├── utils/                   dateRange, metrics (% change), patientClassification, cache, httpError
│   │   └── docs/openapi.js          Swagger / OpenAPI spec
│   ├── test/                        Jest unit tests
│   ├── Dockerfile · docker-entrypoint.sh · .env.example
├── frontend/                        React + Vite (JSX)
│   ├── src/
│   │   ├── api/                     axios client (auth header, 401 → logout), endpoints
│   │   ├── auth/                    AuthContext
│   │   ├── hooks/                   useDateRange (URL-synced), react-query hooks
│   │   ├── components/
│   │   │   ├── layout/              Sidebar, Topbar, Layout
│   │   │   ├── ui/                  Card, Badge, Avatar, DateRangePicker, Loading/Empty/Error states
│   │   │   └── dashboard/           KPI cards, charts, lists, tables (one file per widget)
│   │   ├── pages/                   Login, Dashboard
│   │   └── lib/                     formatters, colour tokens
│   ├── Dockerfile · nginx.conf
├── deploy/                          Caddyfile, host-nginx alternative
├── scripts/smoke-test.sh            live API checks
├── docker-compose.yml               local stack
├── docker-compose.prod.yml          production stack with HTTPS
└── .github/workflows/ci.yml
```

## Decisions & what I'd improve

### Decisions
- **Plain Node.js + Express + `pg`, no framework magic and no ORM.** Every database call is visible SQL in `src/services/`, and the schema is one `schema.sql` file. That keeps the code easy to read, explain and debug. `CREATE TABLE IF NOT EXISTS` makes `db:init` safe to run on every start, so no migration tool is needed for this scope.
- **Layering:** routes (HTTP + validation) → services (SQL + business rules) → `db/pool.js`. Each service is created with `createXService(db)`, so tests can pass a fake database.
- **Tenant isolation is explicit:** every query has `hospital_id = $1`, the hospital comes only from the verified JWT, cross-tenant ids return 404 rather than 403, unknown params are rejected, and a test asserts the scoping for every query.
- **Business rules are pure functions** (`percentChange`, `previousPeriod`, `buildDailyPatientStats`), unit-tested without a database.
- **Aggregation happens in Postgres** (`COUNT(DISTINCT …)`, `GROUP BY` day, `DISTINCT ON`) rather than pulling rows into Node. Composite indexes on `(hospital_id, scheduled_at)` and `(hospital_id, created_at)` match those queries.
- **Dates are UTC calendar days**, inclusive `from`/`to`, turned into a half-open `[start, end)` interval for SQL. The pool sets the session time zone to UTC.
- **Summary cache:** an in-memory TTL cache keyed by hospital and range, cleared when a request is approved or rejected. The response includes `cached: true|false`.
- **Frontend:** the date range lives in the URL (shareable, survives reload). Each widget is its own React Query query keyed by the range, so a change refetches every widget, and the old numbers stay visible (dimmed) while new data loads. Every widget has loading, empty and error/retry states.
- **Extra widgets from the design** (appointment requests with approve/reject, patient reports with download, patient records) have their own endpoints, so the page matches the Figma file and not only the required list.

### With more time
- Redis for the summary cache (needed once there's more than one API replica) and HTTP `ETag`s.
- Refresh tokens in httpOnly cookies instead of a bearer token in `localStorage`; account lockout; audit log of admin actions.
- Postgres **row-level security** (`SET app.hospital_id`) as a second, database-enforced isolation layer.
- A versioned migration tool (e.g. node-pg-migrate) once the schema starts changing after go-live.
- Hospital-configurable time zone for day buckets (currently UTC).
- Integration tests against a disposable Postgres (Testcontainers) and Playwright E2E tests for the UI.
- Pixel-level design polish once Figma dev-mode access is available (fonts, exact spacing tokens), dark mode, i18n.
- Real report files (S3 + signed URLs), plus the other sidebar modules.

## Screenshots

| | |
|---|---|
| Login | ![Login](docs/screenshots/01-login.png) |
| Date range picker | ![Picker](docs/screenshots/03-date-range-picker.png) |
| Empty state (no data in range) | ![Empty](docs/screenshots/05-empty-state.png) |
| Mobile | ![Mobile](docs/screenshots/06-mobile.png) |
| Second hospital, 60-day range | ![Sunrise](docs/screenshots/04-dashboard-60-days-sunrise.png) |
