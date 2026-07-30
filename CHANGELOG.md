# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- App DB role `stockwell_app` (NOSUPERUSER / NOBYPASSRLS) so FORCE RLS binds at runtime
- Deploy workflow registers a new ECS task definition with the built image and rolls back to the previous revision on failure
- Dependabot for npm and GitHub Actions
- HTTP response compression
- Expanded tenant-isolation and RBAC e2e coverage (warehouses, locations, inventory, VIEWER 403, 409/422)

### Changed
- CI `pnpm audit --audit-level=high --prod` fails the job (no longer soft-fail); pnpm overrides pin patched production transitive deps
- Low-stock evaluator sets `app.tenant_id` per tenant inside a transaction
- Idempotency interceptor missing-key errors use the shared application error envelope
- Unit coverage thresholds: identity/warehousing domain functions ≥90%

### Fixed
- ECS service previously force-redeployed without advancing the image (S-03)

## [0.1.0] - 2026-07-29

### Added
- Multi-tenant inventory API foundation (identity, catalogue, warehousing, inventory)
- Optimistic concurrency, transfers, reservations, idempotency
- Integration/e2e/concurrency proofs, OpenAPI export, seed data
- Production Docker image, Terraform demo stack, deploy/runbook artefacts
