# Stockwell

**Multi-tenant inventory and warehouse management API**

Stockwell solves a problem every warehouse platform hits: keeping stock quantities correct when many operators adjust, reserve, and transfer the same SKU at the same time — without leaking one tenant's data to another.

NestJS · TypeScript · PostgreSQL · Redis · Clean Architecture · optimistic locking · idempotent movements · provable tenant isolation.

[![coverage](https://img.shields.io/badge/coverage-%E2%89%A570%25%20overall%20%C2%B7%20domain%20%E2%89%A590%25-brightgreen)](./coverage)

**Live URL:** _pending deploy — set after ECS/Fly hostname is live_ · Swagger: `/api/docs`

## 3-command setup

```bash
cp .env.example .env && pnpm install
docker compose up -d && pnpm migration:run && pnpm db:seed
pnpm start:dev
```

- API: `http://localhost:3000/api/v1/health/live`
- **Swagger UI (all endpoints + schemas):** [http://localhost:3000/api/docs](http://localhost:3000/api/docs)
  1. Start the API (`pnpm start:dev`)
  2. Open `/api/docs` in the browser
  3. Click **Authorize**, paste a JWT from `POST /api/v1/auth/login` or register (`Bearer <accessToken>`)
  4. Try any protected route from the tag groups (auth, products, warehouses, inventory)
- OpenAPI JSON export: `pnpm openapi:export` → `openapi.json`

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

**In scope:** tenants & auth, warehouses & locations, products, stock balances/movements/reservations, idempotency, concurrency control, structured logging, health checks, one low-stock job, CI/CD, AWS (or Fly fallback).

**Out of scope:** purchase/sales orders, shipments, suppliers/customers, cycle counts, variants, password reset, email verification, dashboards, barcoding, forecasting, soft-delete APIs (`deleted_at` columns reserved only — see [`docs/database.md`](docs/database.md)).

## Architecture

```mermaid
flowchart LR
  Client([Client]) --> ALB[ALB]
  ALB --> API[ECS Fargate API]
  API --> PG[(RDS Postgres)]
  API --> Redis[(Redis sidecar)]
  Migrate[One-off migrate task] --> PG
  GH[GitHub Actions] --> ECR[ECR]
  GH --> Migrate
  GH --> API
```

```mermaid
flowchart TB
  Presentation[Presentation<br/>controllers · DTOs · guards]
  Application[Application<br/>use cases · ports]
  Domain[Domain<br/>entities · VOs · errors]
  Infrastructure[Infrastructure<br/>TypeORM · Redis · BullMQ]
  Presentation --> Application
  Application --> Domain
  Infrastructure --> Domain
  Infrastructure --> Application
```

Inventory is the only fully ceremonied aggregate; catalogue and warehousing stay thin. See [ADR-0001](docs/adr/0001-clean-architecture-layering.md).

## Design decisions and trade-offs

| Decision | Trade-off | ADR |
|---|---|---|
| Shared-schema multi-tenancy | Isolation depends on disciplined `tenant_id` + RLS | [0002](docs/adr/0002-shared-schema-multi-tenancy.md) |
| TypeORM | Less type inference than Prisma; better Nest + `FOR UPDATE` | [0003](docs/adr/0003-typeorm-over-prisma-drizzle.md) |
| Static RBAC map | No dynamic permission admin UI | [0004](docs/adr/0004-static-rbac.md) |
| Optimistic lock default; pessimistic transfers | Two lock strategies in one module | [0005](docs/adr/0005-optimistic-locking.md) |
| Idempotency keys in the movement TX | Extra table; required for safe retries | [0006](docs/adr/0006-idempotency-key-design.md) |
| Movements immutable; balances projection | Storage grows; corrections are compensating writes | [0007](docs/adr/0007-movements-immutable-log.md) |
| Redis sidecar, no ElastiCache | Cheap demo; no cross-task shared Redis HA | [0008](docs/adr/0008-aws-topology-elasticache-omission.md) |

HTTP DTOs use **class-validator**; env and non-HTTP boundaries use **Zod** — deliberate split, not an accident.

## Concurrency proof (P-02)

50 parallel absolute adjusts against one balance (optimistic locking):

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

Re-run: `pnpm exec jest --config jest.integration.config.ts --runInBand --testPathPattern=concurrency-adjust`

## Test strategy

| Layer | Tooling | What it proves |
|---|---|---|
| Unit (~60%) | Jest, no I/O | Measured surface in `jest.config.ts` (domain + RBAC + a few thin helpers): overall ≥70%; domain modules ≥90% lines/statements/functions |
| Integration (~35%) | Testcontainers Postgres + Redis | Transactions, locks, idempotency, tenant isolation |
| E2E (~5%) | supertest | Auth + critical HTTP paths |

Mandatory suites: concurrency · tenant isolation (404 not 403) · idempotency · transfer rollback.

## Deliberate omissions

| Not used | Why |
|---|---|
| `worker_threads` / `cluster` | I/O-bound API; ECS scales instances |
| GraphQL | REST matches the resource model |
| Microservices | One well-layered service at this scale |
| Kafka / RabbitMQ | BullMQ is enough for one job type |
| MongoDB | Relational invariants and locks |
| Kubernetes | ECS Fargate is simpler for the demo |
| ElastiCache | Sidecar Redis; see ADR-0008 |

## What breaks at 100×

- Single Fargate task and sidecar Redis become a bottleneck — need shared Redis and horizontal tasks
- `db.t4g.micro` connection and IOPS limits — connection pooling per instance + larger class
- Optimistic-lock conflict rate climbs — backoff, optional batching, metrics on 409s
- Movement table growth — partition / archive by time
- ALB + one region — multi-AZ/multi-region and a real CDN only when latency or HA demands it

## Ship / ops

- Production image: `pnpm docker:build` ([`infra/docker/Dockerfile`](infra/docker/Dockerfile)) — non-root, `dumb-init`, `HEALTHCHECK`
- Terraform: [`infra/terraform/`](infra/terraform/README.md) · billing alarm first
- Deploy: [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) — migrate task before service update
- Runbook: [`docs/runbook.md`](docs/runbook.md)
- Fly fallback: [`docs/deploy-fallback-fly.md`](docs/deploy-fallback-fly.md)

## Scripts

| Command | Purpose |
|---|---|
| `pnpm start:dev` | Hot-reload API |
| `pnpm lint` / `pnpm typecheck` | Static gates |
| `pnpm test` / `pnpm test:cov` | Unit (≥70% measured surface / ≥90% domain lines·fns) |
| `pnpm test:integration` | Testcontainers |
| `pnpm test:e2e` | HTTP critical paths |
| `pnpm db:seed` | Idempotent demo data |
| `pnpm openapi:export` | Emit `openapi.json` |
| `pnpm docker:build` | Production image |
| `pnpm migration:run` / `migration:run:prod` | Schema up (dev / image) |

## Load smoke (optional)

```bash
k6 run -e ACCESS_TOKEN=<jwt> load/smoke.js
```

Thresholds: p95 < 800ms, error rate < 5%.

## License

MIT
