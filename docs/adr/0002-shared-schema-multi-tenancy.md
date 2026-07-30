# ADR-0002: Shared-schema multi-tenancy

## Status
Accepted — 2026-07-29

## Context
Stockwell is a multi-tenant inventory API. Tenant isolation must be real and
testable, without the operational cost of one database (or schema) per tenant
at portfolio scale.

## Decision
Use a **shared schema** with a `tenant_id` discriminator on every tenant-scoped
table. Tenant identity is resolved only from the validated JWT into
`AsyncLocalStorage`. Repositories take `TenantId` as their first parameter.
Transactions issue `SET LOCAL app.tenant_id` so Postgres RLS can backstop
high-risk tables (`stock_balances`, `stock_movements`) when those land.

Cross-tenant access returns **404, never 403**.

## Alternatives considered

### Schema-per-tenant
Pros: stronger isolation; accidental cross-tenant SQL is harder.  
Cons: N migrations, connection/pool complexity, tooling friction.  
Rejected at this scale.

### Database-per-tenant
Pros: strongest isolation.  
Cons: cost and ops overhead unsuitable for a single-engineer portfolio deploy.  
Rejected.

## Consequences
**Positive:** One migration path, one pool, simple local Docker story.  
**Negative:** A missing `tenant_id` predicate is a data breach, not a bug.  
**Accepted trade-off:** We accept shared-schema risk in exchange for operational
simplicity, and mitigate with JWT-only tenant context, repository contracts,
and (for stock tables) RLS.

## Revisit when
Tenant count or compliance requirements make schema- or database-per-tenant
cheaper than the shared-schema controls above.
