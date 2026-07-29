/**
 * Re-exports the shared Testcontainers harness (Postgres + Redis).
 * Integration suites should import from `./harness` going forward.
 */
export {
  startTestDatabase,
  startTestHarness,
  stopTestDatabase,
  stopTestHarness,
  truncateAll,
  type TestHarness,
} from './harness';
