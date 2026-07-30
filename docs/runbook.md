# Runbook — Stockwell

## Deploy (happy path)

1. `main` is green on CI (lint, typecheck, unit, integration, e2e, build, image).
2. Merge triggers [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml):
   - Build digest-pinned image → push to ECR (tag = commit SHA)
   - Capture the **current** service task definition ARN (rollback target)
   - Register one-off migrate task with the new image → **run migrations** → wait for exit 0
   - Register a **new service task definition** with the new image → `update-service --task-definition …`
   - Poll `ALB_HEALTH_URL` (`/api/v1/health/ready`) until 200
3. Smoke: `GET /api/v1/health/live`, login with a seed user, one adjust.

Migrations **never** run in `CMD` / boot. App boot assumes schema is already current.

Required GitHub vars: `ECR_REPOSITORY`, `ECS_CLUSTER`, `ECS_SERVICE`, `ECS_SERVICE_TASK_FAMILY` (API family), optional `ECS_MIGRATE_TASK_FAMILY`, `ALB_HEALTH_URL`.

## Rollback

1. On deploy failure after a service update, the workflow re-points the service at the **previous task definition ARN** captured before the update (same commit SHA / image as the prior release).
2. Manual: `workflow_dispatch` with the previous image tag, or
   `aws ecs update-service --cluster … --service … --task-definition <previous-arn>`.
3. If a migration applied in the failed release, run its `down()` from a one-off task
   using an image that still contains that migration file, then confirm the old task definition is active.
4. Confirm `/api/v1/health/ready` returns 200 and spot-check stock balances for the demo tenant.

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
