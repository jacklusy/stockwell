# Database

PostgreSQL 16 · shared-schema multi-tenancy. Full design: `.cursor/reference/05-DATABASE-DESIGN.md`.

## Tables (current)

| Table | Migration | Notes |
|---|---|---|
| `tenants` | `1735000000000-CreateTenantsAndUsers` | Global root of isolation; `citext` slug; status active\|suspended |
| `users` | `1735000000000-CreateTenantsAndUsers` | Global; `citext` email; `password_hash` never exposed |
| `memberships` | `1735100000000-CreateMembershipsAndRefreshTokens` | Tenant-scoped authz; role OWNER\|MANAGER\|OPERATOR\|VIEWER; `uq (tenant_id, user_id)` |
| `refresh_tokens` | `1735100000000-CreateMembershipsAndRefreshTokens` | Hashed tokens only; rotation chain via `replaced_by_id`; partial index on active |

### Memberships
- `tenant_id` FK → tenants ON DELETE CASCADE
- `user_id` FK → users ON DELETE CASCADE
- Audit: `created_at`, `updated_at`
- Index: `idx_memberships_user (user_id)`

### Refresh tokens
- `user_id` FK → users ON DELETE CASCADE
- `token_hash` unique; never store raw token
- `replaced_by_id` self-FK for rotation
- Partial index: `idx_refresh_tokens_user_active (user_id) WHERE revoked_at IS NULL`

`synchronize: false` in every environment. Migrations are the only schema path.

## Commands

```bash
pnpm migration:run
pnpm migration:revert
```
