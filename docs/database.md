# Database

PostgreSQL 16 · shared-schema multi-tenancy. Full design: `.cursor/reference/05-DATABASE-DESIGN.md`.

## Tables (current)

| Table | Migration | Notes |
|---|---|---|
| `tenants` | `1735000000000-CreateTenantsAndUsers` | Global root of isolation; `citext` slug |
| `users` | `1735000000000-CreateTenantsAndUsers` | Global; `citext` email; `password_hash` never exposed |

`synchronize: false` in every environment. Migrations are the only schema path.

## Commands

```bash
pnpm migration:run
pnpm migration:revert
```
