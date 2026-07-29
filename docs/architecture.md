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
