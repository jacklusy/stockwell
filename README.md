# Stockwell

**Multi-tenant inventory and warehouse management API**

Stockwell solves a problem every warehouse platform hits: keeping stock quantities correct when many operators adjust, reserve, and transfer the same SKU at the same time — without leaking one tenant's data to another.

This is a NestJS / TypeScript / PostgreSQL / Redis backend built to demonstrate Clean Architecture, optimistic locking, idempotent stock movements, and provable tenant isolation.

[![coverage](https://img.shields.io/badge/coverage-%E2%89%A570%25%20overall%20%C2%B7%20domain%20%E2%89%A590%25-brightgreen)](./coverage)

## Status

EPIC 4–5 complete on this branch — reliability (transfers, reservations, logging, health, low-stock) and proof (Testcontainers, concurrency suite, coverage gates, seed, OpenAPI).

```bash
cp .env.example .env
pnpm install
docker compose up -d
pnpm migration:run
pnpm db:seed
pnpm start:dev
```

- API: `http://localhost:3000/api/v1/health/live`
- Swagger: `http://localhost:3000/api/docs`

### Seed logins

Password for all seeded users: `CorrectHorseBatteryStaple1!`

| Email | Tenant | Role |
|---|---|---|
| `owner@acme.test` | acme | OWNER |
| `manager@acme.test` | acme | MANAGER |
| `operator@acme.test` | acme | OPERATOR |
| `owner@globex.test` | globex | OWNER |
| `viewer@globex.test` | globex | VIEWER |

## Scope and non-goals

**In scope:** tenants & auth, warehouses & locations, products, stock balances/movements/reservations, idempotency, concurrency control, structured logging, health checks, one low-stock job, CI/CD, AWS (or documented fallback).

**Out of scope:** purchase/sales orders, shipments, suppliers/customers, cycle counts, variants, password reset, email verification, dashboards, barcoding, forecasting.

## Architecture

Four layers, dependencies point inward. Inventory is the only fully ceremonied aggregate; catalogue and warehousing stay thin. See [ADR-0001](docs/adr/0001-clean-architecture-layering.md) · [ADR-0003](docs/adr/0003-typeorm-over-prisma-drizzle.md).

```
Presentation → Application → Domain ← Infrastructure
```

## Concurrency proof (P-02)

50 parallel absolute adjusts against one balance (optimistic locking). Captured output:

```json
{
  "suite": "P-02 parallel adjusts",
  "parallel": 50,
  "startingOnHand": 100,
  "targetOnHand": 99,
  "successes": 1,
  "conflicts409": 49,
  "finalOnHand": 99,
  "neverNegative": true
}
```

Re-run: `pnpm test:integration -- concurrency-adjust` → writes `docs/proof/concurrency-result.json`.

## Scripts

| Command | Purpose |
|---|---|
| `pnpm start:dev` | Hot-reload API |
| `pnpm lint` / `pnpm typecheck` | Static gates |
| `pnpm test` / `pnpm test:cov` | Unit tests (≥70% overall on measured surface, ≥90% domain) |
| `pnpm test:integration` | Real Postgres + Redis via Testcontainers |
| `pnpm db:seed` | Idempotent demo data |
| `pnpm openapi:export` | Emit `openapi.json` |
| `pnpm deps:cruise` | Layer / cycle graph |
| `pnpm migration:run` | Apply migrations |
| `pnpm migration:revert` | Roll back last migration |

## Load smoke (optional P-06)

```bash
k6 run -e ACCESS_TOKEN=<jwt> load/smoke.js
```

Gate in `load/smoke.js`: **p95 < 800ms**, error rate < 5% (5 VUs × 30s against `/health/live`, `/health/ready`, and `/auth/me`). Record a local run here after demo deploy:

| Metric | Threshold | Last local run |
|---|---|---|
| http_req_duration p95 | < 800ms | _run `k6` and paste_ |
| http_req_failed | < 5% | _run `k6` and paste_ |

## License

MIT
