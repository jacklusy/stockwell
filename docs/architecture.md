# Architecture

Stockwell uses Clean Architecture with four layers. Dependencies point **inward only**.

```
┌─────────────────────────────────────────────┐
│  PRESENTATION   controllers, DTOs, guards   │
├─────────────────────────────────────────────┤
│  APPLICATION    use cases, ports            │
├─────────────────────────────────────────────┤
│  DOMAIN         entities, VOs, events       │  ← pure TypeScript
├─────────────────────────────────────────────┤
│  INFRASTRUCTURE repositories, ORM, Redis    │  implements ports
└─────────────────────────────────────────────┘
```

Domain purity is enforced by ESLint boundaries, dependency-cruiser, and CI.
Ceremony is concentrated on the inventory aggregate — see ADR-0001.

## Health probes

| Endpoint | Purpose | Dependencies |
|---|---|---|
| `GET /api/v1/health/live` | Liveness — is the process up? | **None.** Must not check DB or Redis. |
| `GET /api/v1/health/ready` | Readiness — should traffic be routed here? | TypeORM ping + Redis ping |

If liveness checks the database, a transient Postgres blip causes the orchestrator to kill healthy tasks.
