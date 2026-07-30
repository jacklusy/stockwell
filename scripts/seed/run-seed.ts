import 'reflect-metadata';

import { faker } from '@faker-js/faker';
import type { DataSource } from 'typeorm';

import dataSource from '@/database/data-source';
import {
  asLocationId,
  asProductId,
  asTenantId,
  asUserId,
} from '@/shared/domain/branded-ids';
import { UuidV7IdGenerator } from '@/shared/infrastructure/id/uuid-v7-id-generator';

import { Product } from '@/modules/catalogue/domain/entities/product.entity';
import { ProductOrmEntity } from '@/modules/catalogue/infrastructure/persistence/entities/product.orm-entity';
import { TypeOrmProductRepository } from '@/modules/catalogue/infrastructure/persistence/repositories/typeorm-product.repository';
import { Membership } from '@/modules/identity/domain/entities/membership.entity';
import { Tenant } from '@/modules/identity/domain/entities/tenant.entity';
import { User } from '@/modules/identity/domain/entities/user.entity';
import type { MembershipRoleName } from '@/modules/identity/domain/value-objects/membership-role.vo';
import { Argon2PasswordHasher } from '@/modules/identity/infrastructure/crypto/argon2-password-hasher';
import { MembershipOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/membership.orm-entity';
import { TenantOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/tenant.orm-entity';
import { UserOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/user.orm-entity';
import { TypeOrmMembershipRepository } from '@/modules/identity/infrastructure/persistence/repositories/typeorm-membership.repository';
import { TypeOrmTenantRepository } from '@/modules/identity/infrastructure/persistence/repositories/typeorm-tenant.repository';
import { TypeOrmUserRepository } from '@/modules/identity/infrastructure/persistence/repositories/typeorm-user.repository';
import { StockBalance } from '@/modules/inventory/domain/entities/stock-balance.entity';
import { Quantity } from '@/modules/inventory/domain/value-objects/quantity.vo';
import { StockBalanceOrmEntity } from '@/modules/inventory/infrastructure/persistence/entities/stock-balance.orm-entity';
import { StockMovementOrmEntity } from '@/modules/inventory/infrastructure/persistence/entities/stock-movement.orm-entity';
import { TypeOrmStockBalanceRepository } from '@/modules/inventory/infrastructure/persistence/repositories/typeorm-stock-balance.repository';
import { TypeOrmStockMovementRepository } from '@/modules/inventory/infrastructure/persistence/repositories/typeorm-stock-movement.repository';
import { Location } from '@/modules/warehousing/domain/entities/location.entity';
import { Warehouse } from '@/modules/warehousing/domain/entities/warehouse.entity';
import { LocationOrmEntity } from '@/modules/warehousing/infrastructure/persistence/entities/location.orm-entity';
import { WarehouseOrmEntity } from '@/modules/warehousing/infrastructure/persistence/entities/warehouse.orm-entity';
import { TypeOrmLocationRepository } from '@/modules/warehousing/infrastructure/persistence/repositories/typeorm-location.repository';
import { TypeOrmWarehouseRepository } from '@/modules/warehousing/infrastructure/persistence/repositories/typeorm-warehouse.repository';

/** Fixed demo password documented in the README. */
export const SEED_PASSWORD = 'CorrectHorseBatteryStaple1!';

const FAKER_SEED = 42;
const PRODUCT_COUNT = 50;
const MOVEMENTS_TARGET = 500;
const LOW_STOCK_COUNT = 5;

type SeedUser = {
  email: string;
  fullName: string;
  role: MembershipRoleName;
  tenantSlug: 'acme' | 'globex';
};

const SEED_USERS: readonly SeedUser[] = [
  {
    email: 'owner@acme.test',
    fullName: 'Ada Owner',
    role: 'OWNER',
    tenantSlug: 'acme',
  },
  {
    email: 'manager@acme.test',
    fullName: 'Morgan Manager',
    role: 'MANAGER',
    tenantSlug: 'acme',
  },
  {
    email: 'operator@acme.test',
    fullName: 'Ollie Operator',
    role: 'OPERATOR',
    tenantSlug: 'acme',
  },
  {
    email: 'viewer@globex.test',
    fullName: 'Vera Viewer',
    role: 'VIEWER',
    tenantSlug: 'globex',
  },
];

async function truncate(ds: DataSource): Promise<void> {
  await ds.query(`
    TRUNCATE TABLE
      low_stock_alerts,
      stock_reservations,
      stock_movements,
      stock_balances,
      idempotency_keys,
      locations,
      warehouses,
      products,
      refresh_tokens,
      memberships,
      users,
      tenants
    RESTART IDENTITY CASCADE
  `);
}

/**
 * Idempotent seed — truncate then rebuild demo tenants (database doc §7).
 */
export async function runSeed(): Promise<void> {
  faker.seed(FAKER_SEED);
  const ids = new UuidV7IdGenerator();
  const hasher = new Argon2PasswordHasher();
  const now = new Date('2026-01-15T10:00:00.000Z');

  const ds = dataSource.isInitialized ? dataSource : await dataSource.initialize();
  await truncate(ds);

  const tenants = new TypeOrmTenantRepository(ds.getRepository(TenantOrmEntity));
  const users = new TypeOrmUserRepository(ds.getRepository(UserOrmEntity));
  const memberships = new TypeOrmMembershipRepository(ds.getRepository(MembershipOrmEntity));
  const warehouses = new TypeOrmWarehouseRepository(ds.getRepository(WarehouseOrmEntity));
  const locations = new TypeOrmLocationRepository(ds.getRepository(LocationOrmEntity));
  const products = new TypeOrmProductRepository(ds.getRepository(ProductOrmEntity));
  const balances = new TypeOrmStockBalanceRepository(ds.getRepository(StockBalanceOrmEntity));
  const movements = new TypeOrmStockMovementRepository(ds.getRepository(StockMovementOrmEntity));

  const passwordHash = await hasher.hash(SEED_PASSWORD);

  const acme = Tenant.create({
    id: ids.generate(),
    name: 'Acme Warehousing',
    slug: 'acme',
    now,
  });
  const globex = Tenant.create({
    id: ids.generate(),
    name: 'Globex Logistics',
    slug: 'globex',
    now,
  });
  await tenants.save(acme);
  await tenants.save(globex);

  const tenantBySlug = { acme, globex } as const;
  const userByEmail = new Map<string, User>();

  for (const spec of SEED_USERS) {
    const user = User.create({
      id: ids.generate(),
      email: spec.email,
      passwordHash,
      fullName: spec.fullName,
      now,
    });
    await users.save(user);
    userByEmail.set(spec.email, user);

    const tenant = tenantBySlug[spec.tenantSlug];
    await memberships.save(
      asTenantId(tenant.id),
      Membership.create({
        id: ids.generate(),
        tenantId: tenant.id,
        userId: user.id,
        role: spec.role,
        now,
      }),
    );
  }

  // Globex also needs an OWNER so the tenant is usable for login demos.
  const globexOwner = User.create({
    id: ids.generate(),
    email: 'owner@globex.test',
    passwordHash,
    fullName: 'Grace Globex',
    now,
  });
  await users.save(globexOwner);
  await memberships.save(
    asTenantId(globex.id),
    Membership.create({
      id: ids.generate(),
      tenantId: globex.id,
      userId: globexOwner.id,
      role: 'OWNER',
      now,
    }),
  );

  const acmeOwner = userByEmail.get('owner@acme.test');
  if (!acmeOwner) {
    throw new Error('Expected Acme owner in seed users');
  }

  await seedTenantCatalogue({
    tenant: acme,
    actorUserId: acmeOwner.id,
    ids,
    now,
    warehouses,
    locations,
    products,
    balances,
    movements,
    lowStock: true,
  });

  await seedTenantCatalogue({
    tenant: globex,
    actorUserId: globexOwner.id,
    ids,
    now,
    warehouses,
    locations,
    products,
    balances,
    movements,
    lowStock: false,
    productCount: 10,
    movementsTarget: 40,
  });

  process.stdout.write(`Seed complete.
Tenants: acme (${acme.id}), globex (${globex.id})
Password for all users: ${SEED_PASSWORD}
Users: ${SEED_USERS.map((u) => u.email).join(', ')}, owner@globex.test
`);
}

async function seedTenantCatalogue(params: {
  tenant: Tenant;
  actorUserId: string;
  ids: UuidV7IdGenerator;
  now: Date;
  warehouses: TypeOrmWarehouseRepository;
  locations: TypeOrmLocationRepository;
  products: TypeOrmProductRepository;
  balances: TypeOrmStockBalanceRepository;
  movements: TypeOrmStockMovementRepository;
  lowStock: boolean;
  productCount?: number;
  movementsTarget?: number;
}): Promise<void> {
  const productCount = params.productCount ?? PRODUCT_COUNT;
  const movementsTarget = params.movementsTarget ?? MOVEMENTS_TARGET;
  const tenantId = asTenantId(params.tenant.id);

  const whA = Warehouse.create({
    id: params.ids.generate(),
    tenantId: params.tenant.id,
    code: 'WH-EAST',
    name: 'East Hub',
    now: params.now,
  });
  const whB = Warehouse.create({
    id: params.ids.generate(),
    tenantId: params.tenant.id,
    code: 'WH-WEST',
    name: 'West Hub',
    now: params.now,
  });
  await params.warehouses.save(tenantId, whA);
  await params.warehouses.save(tenantId, whB);

  const locationIds: string[] = [];
  for (const [warehouse, prefix] of [
    [whA, 'E'] as const,
    [whB, 'W'] as const,
  ]) {
    for (let i = 1; i <= 6; i += 1) {
      const location = Location.create({
        id: params.ids.generate(),
        tenantId: params.tenant.id,
        warehouseId: warehouse.id,
        code: `${prefix}-${String(i).padStart(2, '0')}`,
        zone: `Z${i}`,
        now: params.now,
      });
      await params.locations.save(tenantId, location);
      locationIds.push(location.id);
    }
  }

  const productIds: string[] = [];
  for (let i = 0; i < productCount; i += 1) {
    const isLow = params.lowStock && i < LOW_STOCK_COUNT;
    const product = Product.create({
      id: params.ids.generate(),
      tenantId: params.tenant.id,
      sku: `SKU-${params.tenant.slug.value.toUpperCase()}-${String(i + 1).padStart(3, '0')}`,
      name: faker.commerce.productName(),
      unitOfMeasure: 'EACH',
      reorderPoint: isLow ? 50 : faker.number.int({ min: 5, max: 25 }),
      now: params.now,
    });
    await params.products.save(tenantId, product);
    productIds.push(product.id);
  }

  let movementsCreated = 0;
  let productIndex = 0;
  while (movementsCreated < movementsTarget && productIds.length > 0) {
    const productId = productIds[productIndex % productIds.length];
    const locationId = locationIds[productIndex % locationIds.length];
    if (!productId || !locationId) {
      break;
    }

    const isLowProduct = params.lowStock && productIndex % productIds.length < LOW_STOCK_COUNT;
    const targetQty = isLowProduct
      ? faker.number.int({ min: 1, max: 10 })
      : faker.number.int({ min: 20, max: 200 });

    const brandedProductId = asProductId(productId);
    const brandedLocationId = asLocationId(locationId);

    let balance = await params.balances.findByProductAndLocation(
      tenantId,
      brandedProductId,
      brandedLocationId,
    );
    let expectedVersion = 0;
    if (!balance) {
      balance = StockBalance.create({
        id: params.ids.generate(),
        tenantId: params.tenant.id,
        productId,
        locationId,
        now: params.now,
      });
    } else {
      expectedVersion = balance.version;
    }

    const before = balance.onHand.value;
    if (before === targetQty) {
      productIndex += 1;
      continue;
    }

    balance.adjust(Quantity.of(targetQty), `Seed movement ${movementsCreated + 1}`, params.now);
    const drafts = balance.pullPendingMovements();
    if (drafts.length === 0) {
      productIndex += 1;
      continue;
    }

    await params.balances.save(tenantId, balance, expectedVersion);
    const draft = drafts[0];
    if (!draft) {
      throw new Error('Expected movement draft after seed adjust');
    }

    await params.movements.insert(tenantId, {
      id: params.ids.generate(),
      tenantId,
      productId: brandedProductId,
      locationId: brandedLocationId,
      type: draft.type,
      quantityDelta: draft.quantityDelta,
      resultingQuantity: draft.resultingQuantity,
      reason: draft.reason,
      idempotencyKeyId: null,
      linkedMovementId: null,
      occurredAt: params.now,
      createdBy: asUserId(params.actorUserId),
    });

    movementsCreated += 1;
    productIndex += 1;
  }
}

void runSeed()
  .then(async () => {
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
    process.exit(0);
  })
  .catch(async (error: unknown) => {
    process.stderr.write(`${String(error)}\n`);
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
    process.exit(1);
  });
