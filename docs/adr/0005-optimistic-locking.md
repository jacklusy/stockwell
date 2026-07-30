# ADR-0005: Optimistic locking by default; pessimistic for transfers

## Status
Accepted — 2026-07-29 (amended 2026-07-29 for transfer lock ordering)

## Context
Stock balances are concurrently mutable. Adjustments must not silently overwrite each other. Transfers mutate **two** rows and can deadlock if opposite directions lock in opposite orders.

## Decision
1. **Default (adjust, receive, issue):** integer `version` with compare-and-set (`WHERE version = :expected`). Zero rows → `ConcurrencyConflictError` → HTTP 409.
2. **Transfers:** `SELECT … FOR UPDATE` on both balances in one transaction, always **`ORDER BY id ASC`** (lower UUID first). Insert a linked `TRANSFER_OUT` / `TRANSFER_IN` pair. The `linked_movement_id` FK is `DEFERRABLE INITIALLY DEFERRED` so mutual links can be written in one commit.

## Alternatives considered
### Pessimistic lock on every mutation
Pros: simpler under load. Cons: serialises unrelated adjustments. Rejected as the default.
### Last-write-wins
Pros: no conflict handling. Cons: silent stock loss. Rejected.
### Lock without ordered acquisition
Pros: less ceremony. Cons: A→B concurrent with B→A deadlocks. Rejected.

## Consequences
**Positive:** Lost updates surface as 409; cross-location transfers do not deadlock; transfer atomicity is transactional.
**Negative:** Clients must retry on 409; transfer path holds row locks longer than optimistic adjusts.
**Accepted trade-off:** Two lock strategies in one module — optimistic for single-row writes, pessimistic with total order for multi-row transfers.

## Revisit when
Conflict rates on adjusts become operationally painful, or a third multi-row operation needs a shared lock helper.
