# Stockwell Terraform (S-02)

Minimal AWS demo topology. **Billing alarm is applied first** (wired via `depends_on` on compute).

## Layout

```
infra/terraform/
  modules/billing|network|secrets|data|compute
  envs/demo/
```

## Surface

| Resource | Choice |
|---|---|
| Compute | ECS Fargate 0.5 vCPU / 1 GB, 1 task |
| Database | RDS Postgres `db.t4g.micro` |
| Cache/queue | Redis **sidecar** in the same task (no ElastiCache) |
| Edge | ALB → `/api/v1/health/ready` |
| Secrets | Secrets Manager ARNs only — zero secret values in `.tf` |
| Images | ECR, immutable tags |

## Local validate (no AWS credentials required for fmt)

```bash
cd infra/terraform/envs/demo
terraform fmt -recursive ../..
terraform init -backend=false
terraform validate
```

## Apply notes

1. Copy `terraform.tfvars.example` → `terraform.tfvars` (gitignored).
2. Confirm SNS email subscription for the billing alarm.
3. `terraform apply` — populate Secrets Manager values for `DATABASE_URL`, JWT secrets, `REDIS_URL=redis://127.0.0.1:6379` (sidecar).
4. Push an image to ECR, then deploy via `.github/workflows/deploy.yml`.

## Fallback

If AWS cost or time is a problem, use [Fly.io fallback](../../docs/deploy-fallback-fly.md) and keep this Terraform as a validated plan only. See ADR-0008.
