# ADR-0007: Movements as an immutable log; balances as a projection

## Status
Accepted — 2026-07-30

## Context
Stock quantity must be auditable. Operators (and interviewers) ask “how did we
get to this number?” A mutable balance row alone cannot answer that. Concurrent
adjustments also need a clear conflict model that does not rewrite history.

## Decision
Treat `stock_movements` as an **append-only log**. Updates and deletes are
blocked by a database trigger. `stock_balances` is the current projection
updated in the **same transaction** as the movement insert.

Absolute adjusts, receives, issues, transfers, and reservation consumes all
emit movement rows. Idempotency keys bind to the movement transaction so a
retry cannot invent a second history entry for the same logical write.

## Alternatives considered

### Mutable balance only
Pros: fewer tables, simpler reads.  
Cons: no audit trail; silent overwrite under concurrency. Rejected.

### Event sourcing with full replay for every read
Pros: strongest audit story.  
Cons: replay cost and complexity exceed a portfolio demo. Rejected for v1 —
we keep the movement log and a live projection instead.

### Soft-delete movements
Pros: “undo” without triggers.  
Cons: quantities become ambiguous; CHECK constraints harder. Rejected.

## Consequences
**Positive:** Every quantity change is reconstructable; concurrency conflicts
surface as 409 rather than corrupted history; DB trigger is a final backstop.  
**Negative:** Storage grows with every mutation; “correcting” a mistake means
a compensating movement, not an edit.  
**Accepted trade-off:** Slightly more write amplification and storage in
exchange for an auditable, concurrency-safe stock history.

## Revisit when
Reporting needs period-close snapshots, or movement volume forces partitioning
/ archival policies.
