# VoltPulse

**English** | [繁體中文](README.zh-TW.md)

A personal logbook for your electric car's charging sessions.

## What is this?

Every time you charge, you type in four numbers: the odometer reading, the battery level before and after (%), and the kWh you put in. VoltPulse does the rest. It works out how much energy your car uses per 100 km, what each kilometre costs you, and how things change month by month, then shows it on neon-styled charts.

You run it yourself (on your laptop or a small server), and you are the only user. Your data stays in a single SQLite file that you own.

![Dashboard](docs/screenshots/dashboard.jpg)

## Features

- **Fast charge entry.** The previous odometer and battery level are filled in for you, and you can type just the distance driven since last time. A live preview shows the distance, estimated consumption and efficiency before you save.
- **Dashboard.** Odometer, latest battery level, total energy and cost, average efficiency, cost per km, this month's distance and spend, plus monthly charts.
- **History.** Sort by date, filter by charge type (Supercharger, public AC, public DC), and view, edit or delete any record.
- **Analytics.** 12-month trends, best and worst efficiency, charge-type share and price comparison.
- **Private by design.** Single user. The username and password live in environment variables, and every API call needs a Bearer token. Login attempts are rate-limited.
- **Your data, portable.** Export everything to JSON, import it back, or load demo data to try the app.
- **Two languages.** English and Traditional Chinese, switchable in Settings. The choice is remembered per browser, and the first visit follows your browser's language. API error messages follow it too.
- **Responsive.** Works on desktop and phone, with hand-drawn SVG charts and no chart library.

| History | Analytics |
|---|---|
| ![History](docs/screenshots/history.jpg) | ![Analytics](docs/screenshots/analytics.jpg) |

## Tech Stack

| Part | Built with |
|---|---|
| Frontend | Vue 3, Vite, TypeScript, Pinia, Vue Router |
| Backend | FastAPI, SQLAlchemy, SQLite, PyJWT |
| Tooling | uv, Vitest, pytest, Docker |

## Getting Started

### Prerequisites

- Node.js 22 or newer
- Python 3.11 or newer, and [uv](https://docs.astral.sh/uv/)

### 1. Start the backend

```bash
cd backend
cp .env.example .env     # then edit it: set AUTH_USERNAME, AUTH_PASSWORD and JWT_SECRET
uv sync
uv run uvicorn app.main:create_app --factory --reload --port 8000
```

Generate a secret for `JWT_SECRET` with:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

The server refuses to start if a required variable is missing. API docs are at http://localhost:8000/docs.

### 2. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and sign in with the username and password you set in `.env`. During development, Vite forwards `/api` to `127.0.0.1:8000`, so there is nothing else to configure.

Tip: on a fresh install, open **Settings → Load demo data** to see the app with sample records.

### Run the tests

```bash
cd backend && uv run pytest
cd frontend && npm test
```

## How the numbers are calculated

```
distance driven   = this odometer − previous odometer
energy used       = (previous SOC after charging − SOC before this charge) / 100 × battery capacity
efficiency        = energy used / distance driven × 100        (kWh/100km)
```

The first record uses the initial odometer and initial SOC from **Settings**. Set your battery capacity there too (check your car's spec sheet; many mid-size EVs are around 75–80 kWh).

## Configuration

All backend settings are environment variables (or entries in `backend/.env`).

| Variable | Required | Description |
|---|---|---|
| `AUTH_USERNAME` | yes | Login username |
| `AUTH_PASSWORD` | yes | Login password, at least 8 characters |
| `JWT_SECRET` | yes | Token signing key, at least 32 characters. Changing it signs everyone out |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | | Token lifetime. Default 10080 (7 days) |
| `DATABASE_URL` | | Default `sqlite:///./data/voltpulse.db` |
| `CORS_ORIGINS` | | Comma-separated frontend URLs. Default is the Vite dev server |
| `ENABLE_DOCS` | | Serve `/docs`. Default `true`; set `false` in production |
| `LOGIN_THROTTLE_ENABLED` | | Limit failed logins per client IP. Default `true` |
| `LOGIN_MAX_ATTEMPTS`, `LOGIN_LOCK_SECONDS` | | Defaults: 5 failures, then a 300 second lock |
| `CLIENT_IP_HEADER` | | Header holding the real client IP, e.g. `CF-Connecting-IP` behind Cloudflare |

Frontend (build time): `VITE_API_BASE_URL` points to the backend when it runs on a different domain. Leave it empty to use the same-origin `/api`. See `frontend/.env.example`.

## Deployment

The frontend and backend each have a Dockerfile, so they can be deployed separately, including on different domains.

**Backend** (Python 3.12):

```bash
cd backend
docker build -t voltpulse-backend .
docker run -d --name voltpulse-backend -p 8000:8000 \
  -v voltpulse-data:/data \
  -e AUTH_USERNAME=admin -e AUTH_PASSWORD='a-long-password' -e JWT_SECRET='at-least-32-characters' \
  -e CORS_ORIGINS=https://voltpulse.example.com \
  -e ENABLE_DOCS=false \
  voltpulse-backend
```

- Mount a volume on `/data`. The SQLite file lives there, and without a volume the data disappears when the container is recreated.
- It runs a single worker on purpose, because the login-failure counter lives in memory.

**Frontend** (nginx):

```bash
cd frontend
docker build --build-arg VITE_API_BASE_URL=https://api.example.com/api -t voltpulse-frontend .
docker run -p 8080:8080 voltpulse-frontend
```

When the two run on different domains, three things must agree: the backend's `CORS_ORIGINS` lists the frontend URL, the frontend is built with `VITE_API_BASE_URL`, and `connect-src` in `frontend/nginx.conf` includes the backend URL. If you serve both from one domain instead, enable the commented `/api/` proxy block in `nginx.conf`.

## Security notes

- Use HTTPS in production. Otherwise the password and token travel in clear text.
- Behind Cloudflare, set `CLIENT_IP_HEADER=CF-Connecting-IP` so the login limit counts real client IPs. Anyone who can reach the backend directly can forge that header, so only accept traffic from Cloudflare (a Cloudflare Tunnel, or a firewall that allows only Cloudflare's IP ranges).
- Behind another reverse proxy, set `FORWARDED_ALLOW_IPS` to the proxy's IP so uvicorn trusts `X-Forwarded-For`. Never set it to `*` when the backend is directly reachable.
- The frontend keeps the token in `localStorage`, which any cross-site scripting bug could read. The app loads no third-party scripts, which limits that risk.

## API overview

All endpoints live under `/api`. Everything except `health` and `auth/login` requires `Authorization: Bearer <token>`. Interactive docs are at `/docs`.

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Health check (public) |
| POST | `/auth/login` | `{username, password}` returns `{access_token, token_type, expires_in}` (public) |
| GET | `/auth/me` | Current user |
| GET, PUT | `/settings` | Vehicle settings |
| GET | `/records` | List. Query: `type`, `sort`, `limit`, `offset` |
| POST | `/records` | Create |
| GET, PUT, DELETE | `/records/{id}` | Read, update, delete one record |
| DELETE | `/records` | Delete all records |
| GET | `/data/export` | Export settings and records |
| PUT | `/data/import` | Replace all data with the given JSON |

Send an `Accept-Language` header (`en` or `zh-TW`) to get error messages in that language; the frontend does this for you.

The server validates every record: SOC between 0 and 100 with `socAfter > socBefore`, `energyKwh > 0`, and an odometer value that sits between the previous and next record. Errors come back as HTTP 422 in FastAPI's standard format.

## Project structure

```
voltpulse-ui/
├── frontend/
│   └── src/
│       ├── api/          API client (adds the token, handles 401)
│       ├── components/   Charts, form fields, cards
│       ├── stores/       auth and charging data (Pinia)
│       ├── utils/        calculations, validation, formatting
│       ├── views/        Login, Dashboard, AddRecord, History, Analytics, Settings
│       └── types/        All TypeScript types
├── backend/
│   └── app/
│       ├── routers/      auth, settings, records, data
│       ├── schemas.py    Request and response models (camelCase, matching the frontend types)
│       ├── crud.py       Database access and business rules
│       └── security.py   JWT and login throttling
└── docs/screenshots/
```

Field names are camelCase on both sides. If you change a field, change `frontend/src/types/index.ts` and `backend/app/schemas.py` together.

## License

VoltPulse is released under the [PolyForm Noncommercial License 1.0.0](LICENSE).

- You may use, modify and share it for **personal and other noncommercial purposes**, such as tracking your own car, hobby projects, study and research.
- You may **not** use it for commercial purposes, such as offering it as a paid service or building it into a commercial product. For a commercial license, contact [wang@zyao.link](mailto:wang@zyao.link).

This is a source-available license, not an OSI-approved open source license.
