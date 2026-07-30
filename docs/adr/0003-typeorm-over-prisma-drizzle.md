# ADR-0003: TypeORM over Prisma / Drizzle

## Status
Accepted — 2026-07-30

## Context
Stockwell needs an ORM that works cleanly with NestJS DI, supports hand-written
migrations with working `down()`, and can take **pessimistic row locks**
(`SELECT … FOR UPDATE`) for cross-location transfers. The portfolio budget does
not allow rewriting the persistence layer twice.

## Decision
Use **TypeORM** with `@nestjs/typeorm`, `synchronize: false` in every
environment, and migrations as a discrete deploy step (never on boot).

Domain entities stay plain TypeScript; ORM entities and mappers live only in
`infrastructure/persistence/`.

## Alternatives considered

### Prisma
Pros: excellent type-safety and DX; schema-first migrations.  
Cons: pessimistic locking and transactional lock ordering are awkward; Nest
integration is less first-class than `@nestjs/typeorm`; query engine is another
runtime to reason about in interview demos.  
Rejected for this project's concurrency story.

### Drizzle
Pros: SQL-shaped, light, strong TypeScript.  
Cons: younger Nest ecosystem; we would own more of the repository boilerplate
and migration/CI wiring in the same 55-hour budget.  
Rejected as higher delivery risk for little gain at this scale.

## Consequences
**Positive:** Mature Nest integration; first-class `FOR UPDATE`; familiar
migration CLI; one persistence style for identity and inventory.  
**Negative:** Weaker end-to-end type inference than Prisma; mappers are
ceremony we must keep honest.  
**Accepted trade-off:** Prefer lock/transaction control and Nest fit over the
best DX/type-safety option.

## Revisit when
Prisma (or Drizzle) gains ergonomic pessimistic locking and Nest-native
transaction helpers that match TypeORM without losing migration discipline.
