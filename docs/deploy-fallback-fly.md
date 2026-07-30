# Deploy fallback — Fly.io

Use this when AWS `terraform apply` is blocked by time or cost (backlog S-02 timebox).
Keep the Terraform under `infra/terraform/` as a **validated plan** (CI `fmt` + `validate`).

## Why Fly.io

- Single region app + managed Postgres add-on is enough for a live demo URL
- Redis via Upstash or a Fly Redis app covers BullMQ + throttling
- Still exercises the production Dockerfile and `migration:run:prod`

## Sketch

```bash
# One-time
fly launch --dockerfile infra/docker/Dockerfile --no-deploy
fly postgres create
fly redis create   # or attach Upstash
fly secrets set DATABASE_URL=... JWT_ACCESS_SECRET=... JWT_REFRESH_SECRET=... REDIS_URL=...

# Release
fly deploy
fly ssh console -C "node ./node_modules/typeorm/cli.js migration:run -d dist/database/data-source.js"
```

Point the README “Live URL” at the Fly app hostname. Document in the PR that AWS Terraform remains the target topology (ADR-0008) and Fly is the interim demo host.
