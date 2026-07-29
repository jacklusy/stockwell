# ADR-0004: Static RBAC over dynamic permission tables

## Status
Accepted — 2026-07-29

## Context
Endpoints need role checks (OWNER / MANAGER / OPERATOR / VIEWER). Dynamic RBAC
(roles, permissions, role_permissions tables + admin API) is a common default
that adds surface area without proving deeper security skill.

## Decision
Store a single `role` enum on `memberships`. Permissions are a **static typed
map in code** (`PERMISSIONS`), enforced by `PermissionsGuard`.

No `roles`, `permissions`, or `role_permissions` tables.

## Alternatives considered

### Dynamic permission tables
Pros: runtime reconfiguration without deploys.  
Cons: three tables, caching, admin API, audit of permission changes — none of
which is the portfolio thesis.  
Rejected.

### Casbin / external policy engines
Pros: expressive policies.  
Cons: extra dependency and ceremony for four roles.  
Rejected.

## Consequences
**Positive:** Permission changes are code-reviewed; the model is obvious in one
file; tests assert VIEWER/OPERATOR boundaries cheaply.  
**Negative:** Changing permissions requires a deploy.  
**Accepted trade-off:** Deploy-time permission changes in exchange for a small,
auditable authorisation model that matches the product’s fixed role set.

**Password hashing:** argon2id via `@node-rs/argon2` (prebuilt bindings) rather
than the `argon2` npm package, which requires a Windows C++ toolset to compile.
Same algorithm; different binding. Revisit if the official `argon2` package
ships reliable prebuilds for our CI and developer platforms.

## Revisit when
Customers need custom roles or per-tenant permission overrides.
