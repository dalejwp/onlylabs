# Mission Control

[![CI](https://github.com/dalejwp/onlylabs/actions/workflows/ci.yml/badge.svg)](https://github.com/dalejwp/onlylabs/actions/workflows/ci.yml)

Task board and automation hub — Next.js + Prisma + SQLite, served behind Nginx on a VPS.

Mission Control is a single-admin kanban board for AI-assisted work: tasks move between columns in real time
(Server-Sent Events), files can be attached as artifacts and turned into jobs, every POST is idempotent, and a
small MCP server exposes cloud memory and Browser Use automation to Claude Code. Prometheus metrics and a
Grafana dashboard ship with it.

> **Proprietary software.** Copyright (c) 2026 AI Only Labs (Pty) Ltd. All rights reserved. The repository is
> visible but not open source; see [LICENSE](LICENSE). Licensing enquiries: dale@aionlylabs.com.

## Quick Start (local dev)

```bash
git clone https://github.com/dalejwp/onlylabs.git && cd onlylabs
npm ci
cp .env.example .env            # fill in required vars (see below)
npx prisma generate --schema=./prisma/schema.prisma
npx prisma migrate deploy --schema=./prisma/schema.prisma
npm run dev                     # http://localhost:3000
```

## Quick Start (Docker)

```bash
cp .env.example .env            # fill in required vars
docker compose up -d            # starts web (port 3000) + minio (port 9000)
```

## Required Environment Variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | SQLite file path e.g. `file:./mission-control.db` |
| `NODE_ENV` | `production` or `development` |
| `MC_ADMIN_EMAIL` | Admin login email |
| `MC_ADMIN_PASSWORD` | Admin login password |
| `MC_AUTH_SECRET` | 32+ byte hex secret for session signing |
| `MATON_API_KEY` | Maton API key for email relay |
| `MC_NOTIFY_EMAIL_TO` | Notification recipient email |
| `MC_NOTIFY_EMAIL_FROM` | Notification sender email |

Optional — see [.env.example](.env.example) for the full list.

Generate a strong secret:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## API Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/_health` | public | Health check — returns `{"ok":true}` |
| `GET` | `/api/status` | session | Task counts by status |
| `GET` | `/api/tasks` | session | List tasks |
| `POST` | `/api/tasks` | session | Create task |
| `PATCH` | `/api/tasks` | session | Move task status |
| `GET` | `/api/sse` | session | Server-Sent Events stream |
| `POST` | `/api/artifacts` | session | Upload a file artifact |
| `GET` | `/api/artifacts?id=` | session | Get artifact metadata |
| `POST` | `/api/run-from-artifact` | session | Schedule job from artifact |
| `POST` | `/api/login` | public | Login |
| `POST` | `/api/logout` | session | Logout |

## Idempotency

Send `Idempotency-Key: <uuid>` on any POST to get idempotent behaviour.
Duplicate keys within 24 hours return the cached response.

```bash
curl -X POST https://mc.example.com/api/tasks \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Cookie: mc_session=<token>" \
  -H "Content-Type: application/json" \
  -d '{"title":"My task"}'
```

## Migrations

```bash
# Apply pending migrations
npx prisma migrate deploy --schema=./prisma/schema.prisma

# Check status
npx prisma migrate status --schema=./prisma/schema.prisma
```

## Rollback

See [docs/golden-path.md](docs/golden-path.md) for full rollback procedure.

Short version:
```bash
# Re-tag previous image and restart
docker tag ghcr.io/<org>/mission-control:<prev-sha> ghcr.io/<org>/mission-control:latest
docker restart mission-control
```

## Scripts

| Script | What it does |
|--------|--------------|
| `npm run dev` | Next.js dev server on http://localhost:3000 |
| `npm run build` / `npm start` | Production build / serve it |
| `npm run lint` | ESLint (Next core-web-vitals + TypeScript) over the whole repo |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Unit tests on Node's built-in runner (Node 22.6+, no extra dependencies) |
| `npm run test:smoke` | Smoke tests against a running instance (`SMOKE_BASE_URL`, optional `SMOKE_AUTH_COOKIE`) |
| `npm run check` | lint + typecheck + unit tests |

## Architecture

```
Browser (React 19 board, /login)
   │  cookie session (HMAC-signed, src/lib/auth.ts) checked by middleware.ts
   ▼
Next.js App Router API (src/app/api/*)
   ├─ /api/tasks, /api/status      task CRUD + counts (Prisma → SQLite via better-sqlite3 adapter)
   ├─ /api/sse                     live updates from an in-process event bus (src/lib/events.ts)
   ├─ /api/artifacts, /run-from-artifact   uploads to MinIO/S3 or local disk, then jobs
   ├─ /api/memory, /api/browser-use        bearer-token API for the MCP server (src/lib/mcpAuth.ts)
   ├─ /api/metrics, /api/health    Prometheus metrics (prom-client) and health check
   └─ idempotency layer (src/lib/idempotency.ts): Idempotency-Key replay for 24 h
tools/mcp-server/   MCP bridge (Claude Code → Mission Control memory + Browser Use)
tools/entrypoint.js container entrypoint (migrations then server); tools/preflight.js deploy checks
observability/      Prometheus + Grafana with a provisioned dashboard
deploy/             Nginx template
prisma/             schema and migrations
test/unit/          unit tests; test/smoke.js end-to-end smoke test
```

## Testing and CI

[.github/workflows/ci.yml](.github/workflows/ci.yml) runs on every push to `main` and every pull request:
`npm ci` → `prisma generate` → lint → typecheck → unit tests → `next build`, plus an MCP server syntax check and an
advisory `npm audit`. It only verifies; nothing is published or deployed. The staging smoke test is a separate manual
workflow ([smoke.yml](.github/workflows/smoke.yml)). Dependabot ([.github/dependabot.yml](.github/dependabot.yml))
opens weekly dependency update PRs.

## Documentation

- [Golden Path Runbook](docs/golden-path.md) — build / run / deploy / rollback
- [Monitoring Guide](docs/monitoring.md) — Prometheus metrics + alert rules
- [Cloud Memory + MCP Setup](docs/cloud-memory-setup.md) — register Claude Code against Mission Control for cross-device persistent memory and Browser Use automation

## License

Proprietary. Copyright (c) 2026 AI Only Labs (Pty) Ltd. All rights reserved. See [LICENSE](LICENSE).
