import { startTestHarness, truncateAll } from '../setup/harness';

describe('Testcontainers harness (P-01)', () => {
  afterAll(async () => {
    // Do not stop here — other integration files share the process lifecycle.
    // The last suite's afterAll (or Jest exit) tears containers down via stopTestHarness.
  });

  it('starts Postgres + Redis once, applies migrations, and truncates cleanly', async () => {
    const harness = await startTestHarness();
    expect(harness.databaseUrl).toContain('postgres');
    expect(harness.redisUrl).toContain('redis');

    await harness.dataSource.query('SELECT 1');
    await truncateAll(harness.dataSource);

    const again = await startTestHarness();
    expect(again.dataSource).toBe(harness.dataSource);
  }, 180_000);
});
