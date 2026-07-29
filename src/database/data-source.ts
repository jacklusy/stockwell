import 'reflect-metadata';

import { DataSource } from 'typeorm';

import { env } from '../config/env.schema';
import { TenantOrmEntity } from '../modules/identity/infrastructure/persistence/entities/tenant.orm-entity';
import { UserOrmEntity } from '../modules/identity/infrastructure/persistence/entities/user.orm-entity';

/**
 * TypeORM CLI data source. synchronize is permanently false —
 * schema changes go through migrations only.
 */
export default new DataSource({
  type: 'postgres',
  url: env.DATABASE_URL,
  ssl: env.DATABASE_SSL ? { rejectUnauthorized: true } : false,
  entities: [TenantOrmEntity, UserOrmEntity],
  migrations: ['src/database/migrations/*.{ts,js}'],
  synchronize: false,
  logging: env.NODE_ENV === 'development',
});
