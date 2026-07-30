# Runbook — Stockwell

## Deploy (happy path)

1. `main` is green on CI (lint, typecheck, unit, integration, e2e, build, image).
2. Merge triggers [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml):
   - Build digest-pinned image → push to ECR (tag = commit SHA)
   - Register one-off task → **run migrations** → wait for exit 0
   - `update-service` + wait stable
   - Poll `ALB_HEALTH_URL` (`/api/v1/health/ready`) until 200
3. Smoke: `GET /api/v1/health/live`, login with a seed user, one adjust.

Migrations **never** run in `CMD` / boot. App boot assumes schema is already current.

## Rollback

1. Redeploy the previous immutable image tag (prior commit SHA) via `workflow_dispatch` or
   `aws ecs update-service --force-new-deployment` against the previous task definition.
2. If a migration applied in the failed release, run its `down()` from a one-off task
   using the **new** image that still contains that migration file, then redeploy the old image.
3. Confirm `/api/v1/health/ready` returns 200 and spot-check stock balances for the demo tenant.

## Three most likely failures

### 1. Readiness fails, liveness OK

**Symptom:** ALB targets unhealthy; `GET /health/live` = 200, `/health/ready` ≠ 200.  
**Meaning:** Process is up; Postgres and/or Redis unreachable.  
**Check:** ECS task events, security groups (app → db:5432), Secrets Manager `DATABASE_URL` / `REDIS_URL`, RDS status.  
**Redis:** sidecar should be `redis://127.0.0.1:6379` inside the task.

### 2. Migration task non-zero exit

**Symptom:** Deploy stops before service update.  
**Check:** CloudWatch log stream for the migrate task; confirm `synchronize` is still false; confirm the migration `up()` is idempotent for the current schema.  
**Fix:** Fix forward with a new migration if the failed one partially applied (expand–contract). Do not edit a merged migration.

### 3. Burst of HTTP 409 on adjusts

**Symptom:** Clients see `CONCURRENCY_CONFLICT` under load.  
**Meaning:** Optimistic locking working as designed — not an outage.  
**Mitigation:** Client retry with jitter; if conflict rate is operationally painful, revisit ADR-0005.

## Local production image

```bash
pnpm docker:build
docker run --rm -p 3000:3000 --env-file .env stockwell:local
docker run --rm --user stockwell stockwell:local id   # expect uid of stockwell, not root
```
