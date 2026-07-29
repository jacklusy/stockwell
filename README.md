# Stockwell

**Multi-tenant inventory and warehouse management API**

Stockwell solves a problem every warehouse platform hits: keeping stock quantities correct when many operators adjust, reserve, and transfer the same SKU at the same time — without leaking one tenant's data to another.

This is a NestJS / TypeScript / PostgreSQL / Redis backend built to demonstrate Clean Architecture, optimistic locking, idempotent stock movements, and provable tenant isolation.

## Status

Foundation (EPIC 1) is in progress. Clone-to-running local stack:

```bash
cp .env.example .env
pnpm install
docker compose up
```

- API: `http://localhost:3000/api/v1/health/live`
- Swagger: `http://localhost:3000/api/docs` (as endpoints land)

## Scope and non-goals

**In scope:** tenants & auth, warehouses & locations, products, stock balances/movements/reservations, idempotency, concurrency control, structured logging, health checks, one low-stock job, CI/CD, AWS (or documented fallback).

**Out of scope:** purchase/sales orders, shipments, suppliers/customers, cycle counts, variants, password reset, email verification, dashboards, barcoding, forecasting.

## Architecture

Four layers, dependencies point inward. Inventory is the only fully ceremonied aggregate; catalogue and warehousing stay thin. See [ADR-0001](docs/adr/0001-clean-architecture-layering.md).

```
Presentation → Application → Domain ← Infrastructure
```

## Scripts

| Command | Purpose |
|---|---|
| `pnpm start:dev` | Hot-reload API |
| `pnpm lint` / `pnpm typecheck` | Static gates |
| `pnpm test` | Unit tests |
| `pnpm deps:cruise` | Layer / cycle graph |
| `pnpm migration:run` | Apply migrations |
| `pnpm migration:revert` | Roll back last migration |

## License

MIT
