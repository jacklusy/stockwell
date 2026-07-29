import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { DataSource } from 'typeorm';

import { MembershipOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/membership.orm-entity';
import { RefreshTokenOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/refresh-token.orm-entity';
import { TenantOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/tenant.orm-entity';
import { UserOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/user.orm-entity';

let container: StartedPostgreSqlContainer | undefined;
let dataSource: DataSource | undefined;

export async function startTestDatabase(): Promise<DataSource> {
  if (dataSource?.isInitialized) {
    return dataSource;
  }

  container = await new PostgreSqlContainer('postgres:16-alpine').start();

  dataSource = new DataSource({
    type: 'postgres',
    url: container.getConnectionUri(),
    entities: [TenantOrmEntity, UserOrmEntity, MembershipOrmEntity, RefreshTokenOrmEntity],
    migrations: ['src/database/migrations/*.{ts,js}'],
    synchronize: false,
    logging: false,
  });

  await dataSource.initialize();
  await dataSource.runMigrations();
  return dataSource;
}

export async function stopTestDatabase(): Promise<void> {
  if (dataSource?.isInitialized) {
    await dataSource.destroy();
  }
  if (container) {
    await container.stop();
  }
  dataSource = undefined;
  container = undefined;
}

export async function truncateAll(ds: DataSource): Promise<void> {
  await ds.query(`
    TRUNCATE TABLE
      refresh_tokens,
      memberships,
      users,
      tenants
    RESTART IDENTITY CASCADE
  `);
}
