# ADR-0008: AWS topology and the ElastiCache omission

## Status
Accepted — 2026-07-30

## Context
The portfolio needs a credible production deploy story: container image,
managed Postgres, queue/cache, load balancer, secrets, and a pipeline that
runs migrations **before** traffic shifts. AWS spend must stay demo-cheap.
ElastiCache alone is roughly $12/month and would not change the architecture
lesson at one-task scale.

## Decision
Deploy a **minimal** topology:

- ECS Fargate (1 task, 0.5 vCPU / 1 GB)
- RDS Postgres `db.t4g.micro`
- **Redis as a sidecar container** in the same task (BullMQ + throttling)
- ALB, ECR, CloudWatch Logs, Secrets Manager
- Billing alarm provisioned **before** other billable resources
- Migrations as a one-off ECS task in `deploy.yml` — never on application boot

Terraform lives under `infra/terraform/` and is validated in CI (`fmt` +
`validate`). Secret **values** never appear in `.tf` files.

If AWS apply is blocked by time or cost, the documented fallback is
**Fly.io** (`docs/deploy-fallback-fly.md`) while keeping Terraform as a
validated plan.

## Alternatives considered

### ElastiCache Redis
Pros: managed HA Redis.  
Cons: cost without a differentiated lesson at this scale. Rejected.

### Kubernetes (EKS)
Pros: industry default at larger scale.  
Cons: control-plane cost and ops surface for a single service. Rejected;
noted as “what I’d use at 100×”.

### Migrate on container boot
Pros: fewer pipeline steps.  
Cons: concurrent migrators when tasks scale. Rejected.

## Consequences
**Positive:** Deploy story fits a demo budget; Redis behaviour is still real;
pipeline makes migration ordering explicit.  
**Negative:** Sidecar Redis dies with the task — no cross-task cache coherency
beyond “we don’t cache stock”; HA Redis is postponed.  
**Accepted trade-off:** Sidecar Redis over ElastiCache to keep monthly cost and
Terraform surface small while still proving BullMQ + rate-limit storage.

## Revisit when
Desired count > 1 requires shared Redis, or compliance requires multi-AZ cache.
