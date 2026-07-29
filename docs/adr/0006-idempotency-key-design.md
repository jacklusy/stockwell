# ADR-0006: Idempotency key design

## Status
Accepted — 2026-07-29

## Context
Clients retry mutating inventory requests (timeouts, mobile networks). Without server-side deduplication, retries create duplicate movements and corrupt balances.

## Decision
Require an `Idempotency-Key` header on `POST /inventory/adjust`. Persist a row in `idempotency_keys` **inside the same transaction** as the balance update and movement insert.

- Unique on `(tenant_id, key, endpoint)`.
- Store a SHA-256 hash of the canonical request body.
- States: `IN_PROGRESS` → `COMPLETED` with cached status + JSON body.
- Same key + same hash → replay cached response.
- Same key + different hash → `IdempotencyKeyReuseError` → HTTP 422.
- Concurrent claim while `IN_PROGRESS` → HTTP 409.

## Alternatives considered
### Redis-only keys
Pros: fast. Cons: separate consistency domain from Postgres; a crash after Redis write and before commit can lose or double-apply. Rejected for stock mutations.
### Idempotency only at the API gateway
Pros: less application code. Cons: gateway cannot share the DB transaction with movements. Rejected.

## Consequences
**Positive:** Exactly-once *effect* for retries with the same key and body; audit trail links movements to keys.
**Negative:** Extra row per mutation; keys need TTL/expiry housekeeping; clients must generate and retain keys.
**Accepted trade-off:** Slight write amplification and storage for correctness under retry.

## Revisit when
Key volume requires partitioning/archival, or additional mutating endpoints need a shared interceptor beyond adjust.
