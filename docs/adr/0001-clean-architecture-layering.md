# ADR-0001: Clean Architecture layering (and where ceremony is skipped)

## Status
Accepted — 2026-07-29

## Context
Stockwell needs a structure that keeps stock invariants independent of Postgres and HTTP,
while remaining deliverable in a 55-hour portfolio budget. Applying identical ceremony to
every entity would burn time on CRUD tables that have no real invariants, and would read
as pattern-following rather than judgement.

## Decision
Adopt four layers with inward-only dependencies:

1. **Presentation** — controllers, DTOs, guards, filters, Swagger
2. **Application** — use cases, ports, orchestration, transaction boundaries
3. **Domain** — entities, value objects, aggregates, domain errors/events (pure TypeScript)
4. **Infrastructure** — TypeORM repositories, Redis, BullMQ, external adapters

**Ceremony is asymmetric on purpose:**

| Area | Layering depth | Why |
|---|---|---|
| **Inventory (`StockBalance`)** | Full Clean Architecture | Real invariants, concurrency, movements, reservations |
| **Warehouse, Product, Location** | Thin entity + repository | Mostly CRUD; inventing value objects here adds noise |
| **Identity** | Domain entities + application use cases | Auth/tenancy rules matter; RBAC stays a static map |

Enforcement is mechanical: `eslint-plugin-boundaries`, `dependency-cruiser`, and a CI check
that domain directories never import `@nestjs/*` or `typeorm`.

**Module emit:** TypeScript targets `ES2022` with all strict flags from the coding-standards
skill. Emit module is **CommonJS** (not NodeNext ESM) because NestJS 10, TypeORM's CLI
(`typeorm-ts-node-commonjs`), and Jest resolve CommonJS reliably; NodeNext + `.js`
extensions broke the migration runner and unit tests. This is a deliberate toolchain
trade-off, not an ignorance of ESM.

## Alternatives considered

### Framework-centric Nest modules only
Pros: fastest to scaffold; idiomatic Nest tutorials.  
Cons: business rules leak into services decorated with Nest; domain becomes untestable without DI.  
Rejected because the concurrency and isolation story requires a pure domain.

### Identical five-layer ceremony for every table
Pros: visual consistency.  
Cons: wraps two-column lookup tables in needless abstractions; reviewers notice.  
Rejected — deliberate asymmetry is the senior signal.

### Hexagonal ports everywhere from day one
Pros: maximum substitutability.  
Cons: port explosion for CRUD.  
Rejected for catalogue/warehousing; kept for inventory and shared kernel ports (`TransactionManager`, `Clock`, `IdGenerator`).

## Consequences
**Positive:** Inventory invariants are unit-testable without I/O; illegal layer imports fail CI.  
**Negative:** More files and mappers than a flat Nest service layout.  
**Accepted trade-off:** Extra ceremony on the inventory aggregate in exchange for a domain that can prove correctness under concurrency — and thin layers elsewhere so the repo does not look like architecture theatre.

## Revisit when
A second aggregate develops invariants as rich as inventory (e.g. full reservation lifecycle becoming a separate aggregate root), or when catalogue rules stop being simple CRUD.
