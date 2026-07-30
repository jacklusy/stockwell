# Database

PostgreSQL 16 · shared-schema multi-tenancy. Full design: `.cursor/reference/05-DATABASE-DESIGN.md`.

## Tables (current)

| Table | Migration | Notes |
|---|---|---|
| `tenants` | `1735000000000-CreateTenantsAndUsers` | Global root of isolation; `citext` slug; status active\|suspended |
| `users` | `1735000000000-CreateTenantsAndUsers` | Global; `citext` email; `password_hash` never exposed |
| `memberships` | `1735100000000-CreateMembershipsAndRefreshTokens` | Tenant-scoped authz; role OWNER\|MANAGER\|OPERATOR\|VIEWER; `uq (tenant_id, user_id)` |
| `refresh_tokens` | `1735100000000-CreateMembershipsAndRefreshTokens` | Hashed tokens only; rotation chain via `replaced_by_id`; partial index on active |
| `warehouses` | `1735200000000-CreateWarehousesLocationsProducts` | Tenant-scoped; soft delete; unique `(tenant_id, code)` where not deleted |
| `locations` | `1735200000000-CreateWarehousesLocationsProducts` | Tenant-scoped; FK warehouse RESTRICT; unique `(warehouse_id, code)` where not deleted |
| `products` | `1735200000000-CreateWarehousesLocationsProducts` | Tenant-scoped catalogue; unique `(tenant_id, sku)` where not deleted |
| `stock_balances` | `1735300000000-CreateStockBalances` | Concurrently mutable projection; `version` + three CHECKs; RLS |
| `idempotency_keys` | `1735400000000-CreateIdempotencyKeys` | Dedup for mutating inventory; unique `(tenant_id, key, endpoint)` |
| `stock_movements` | `1735500000000-CreateStockMovements` | Append-only log; immutability trigger; RLS |
| `stock_reservations` | `1735700000000-CreateStockReservations` | ACTIVE\|RELEASED\|CONSUMED; maintains `reserved_quantity` |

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

### Warehouses
- `tenant_id` FK → tenants ON DELETE CASCADE
- Columns: `code` (citext), `name`, `address` (jsonb nullable), `is_active`, soft `deleted_at`
- Audit: `created_at`, `updated_at`, `created_by`, `updated_by`
- Unique: `uq_warehouses_tenant_code (tenant_id, code) WHERE deleted_at IS NULL`

### Locations
- `tenant_id` FK → tenants ON DELETE CASCADE
- `warehouse_id` FK → warehouses ON DELETE RESTRICT
- Columns: `code` (citext), `zone` nullable, `is_pickable`, soft `deleted_at`
- Unique: `uq_locations_warehouse_code (warehouse_id, code) WHERE deleted_at IS NULL`
- Index: `idx_locations_tenant_warehouse (tenant_id, warehouse_id)`

### Products
- `tenant_id` FK → tenants ON DELETE CASCADE
- Columns: `sku` (citext), `name`, `unit_of_measure` (EACH\|KG\|LITRE\|METRE), `reorder_point` numeric nullable, `is_active`, soft `deleted_at`
- Unique: `uq_products_tenant_sku (tenant_id, sku) WHERE deleted_at IS NULL`
- Index: `idx_products_tenant_reorder (tenant_id, reorder_point) WHERE reorder_point IS NOT NULL AND deleted_at IS NULL`

### Stock balances
- Unique `(tenant_id, product_id, location_id)`
- CHECKs: on_hand ≥ 0, reserved ≥ 0, reserved ≤ on_hand
- `version` for optimistic concurrency (ADR-0005)
- RLS policy `tenant_isolation_stock_balances` using `app.tenant_id`

### Idempotency keys
- Unique `(tenant_id, key, endpoint)`; state IN_PROGRESS\|COMPLETED
- Written in the same transaction as the movement (ADR-0006)

### Stock movements
- Append-only: trigger rejects UPDATE/DELETE
- Types: RECEIPT\|ISSUE\|ADJUSTMENT\|TRANSFER_OUT\|TRANSFER_IN
- RLS policy `tenant_isolation_stock_movements`
- `linked_movement_id` FK is DEFERRABLE INITIALLY DEFERRED (mutual transfer links)

### Stock reservations
- Status ACTIVE\|RELEASED\|CONSUMED; quantity > 0
- Application keeps `stock_balances.reserved_quantity` in sync in the same transaction
- RLS policy `tenant_isolation_stock_reservations`

`synchronize: false` in every environment. Migrations are the only schema path.

## Soft delete (reserved)

`warehouses`, `locations`, and `products` carry `deleted_at` with partial unique indexes so a future soft-delete can reclaim codes/SKUs. **No delete HTTP API or use case exists yet** — the column is schema preparation only (non-goal until a product need lands).

## Roles and RLS

| Role | Purpose |
|---|---|
| `stockwell` (compose owner) | Creates schema / runs migrations (`DATABASE_OWNER_URL`) |
| `stockwell_app` | Runtime API user — `NOSUPERUSER` + `NOBYPASSRLS` so `FORCE ROW LEVEL SECURITY` on `stock_balances`, `stock_movements`, and `stock_reservations` actually binds |

`app.tenant_id` is set per transaction from the JWT (never from headers). Without it, RLS returns zero stock rows.

## Commands

```bash
# Requires DATABASE_OWNER_URL (or a superuser DATABASE_URL) so migrations can create objects/roles
pnpm migration:run
pnpm migration:revert
```
