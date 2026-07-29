# ADR-0005: Optimistic locking by default

## Status
Accepted — 2026-07-29

## Context
Stock balances are concurrently mutable. Adjustments, receipts, and issues must not silently overwrite each other. Transfers later need exclusive locks across two rows, but the default path (adjust) does not.

## Decision
Use an integer `version` column on `stock_balances` with compare-and-set updates (`WHERE version = :expected`). Zero rows affected maps to `ConcurrencyConflictError` → HTTP 409. Pessimistic `FOR UPDATE` is reserved for multi-row transfer use cases (EPIC 4).

## Alternatives considered
### Pessimistic lock on every mutation
Pros: simpler reasoning under load. Cons: serialises unrelated adjustments to the same SKU across locations; higher lock contention. Rejected as the default.
### Last-write-wins
Pros: no conflict handling. Cons: silent stock loss. Rejected.

## Consequences
**Positive:** Lost updates surface as 409; clients can retry with a fresh read.
**Negative:** Clients must handle conflicts; high contention on a single balance increases retry traffic.
**Accepted trade-off:** Application-level retry complexity in exchange for correct stock under concurrency without locking every read.

## Revisit when
Transfer volume dominates and lock strategy needs a dedicated ADR, or conflict rates become operationally painful.
