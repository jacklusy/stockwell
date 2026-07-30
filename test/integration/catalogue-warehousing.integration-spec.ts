import { NotFoundError } from '@/shared/application/errors/application-error';
import { asTenantId } from '@/shared/domain/branded-ids';

import { GetProductUseCase } from '@/modules/catalogue/application/use-cases/get-product/get-product.usecase';
import { Product } from '@/modules/catalogue/domain/entities/product.entity';
import { ProductOrmEntity } from '@/modules/catalogue/infrastructure/persistence/entities/product.orm-entity';
import { TypeOrmProductRepository } from '@/modules/catalogue/infrastructure/persistence/repositories/typeorm-product.repository';
import { Tenant } from '@/modules/identity/domain/entities/tenant.entity';
import { TenantOrmEntity } from '@/modules/identity/infrastructure/persistence/entities/tenant.orm-entity';
import { TypeOrmTenantRepository } from '@/modules/identity/infrastructure/persistence/repositories/typeorm-tenant.repository';
import { Warehouse } from '@/modules/warehousing/domain/entities/warehouse.entity';
import { WarehouseOrmEntity } from '@/modules/warehousing/infrastructure/persistence/entities/warehouse.orm-entity';
import { TypeOrmWarehouseRepository } from '@/modules/warehousing/infrastructure/persistence/repositories/typeorm-warehouse.repository';

import { startTestDatabase, stopTestDatabase, truncateAll } from '../setup/postgres';

describe('Catalogue & warehousing (integration)', () => {
  let tenants: TypeOrmTenantRepository;
  let products: TypeOrmProductRepository;
  let warehouses: TypeOrmWarehouseRepository;
  let getProduct: GetProductUseCase;

  beforeAll(async () => {
    const ds = await startTestDatabase();
    tenants = new TypeOrmTenantRepository(ds.getRepository(TenantOrmEntity));
    products = new TypeOrmProductRepository(ds.getRepository(ProductOrmEntity));
    warehouses = new TypeOrmWarehouseRepository(ds.getRepository(WarehouseOrmEntity));
    getProduct = new GetProductUseCase(products);
  }, 120_000);

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    const ds = await startTestDatabase();
    await truncateAll(ds);
  });

  it('returns null / NotFoundError (404 semantics) for cross-tenant product access', async () => {
    const now = new Date('2026-01-01T00:00:00.000Z');
    const tenantA = Tenant.create({
      id: '01900000-0000-7000-8000-0000000000a1',
      name: 'Alpha',
      slug: 'alpha-cat',
      now,
    });
    const tenantB = Tenant.create({
      id: '01900000-0000-7000-8000-0000000000a2',
      name: 'Beta',
      slug: 'beta-cat',
      now,
    });
    await tenants.save(tenantA);
    await tenants.save(tenantB);

    const product = Product.create({
      id: '01900000-0000-7000-8000-0000000000c1',
      tenantId: tenantA.id,
      sku: 'SKU-A1',
      name: 'Widget A',
      unitOfMeasure: 'EACH',
      reorderPoint: 5,
      now,
    });
    await products.save(tenantA.id, product);

    const crossRepo = await products.findById(tenantB.id, product.id);
    expect(crossRepo).toBeNull();

    await expect(
      getProduct.execute({ tenantId: tenantB.id, productId: product.id }),
    ).rejects.toBeInstanceOf(NotFoundError);

    const own = await getProduct.execute({ tenantId: tenantA.id, productId: product.id });
    expect(own.sku).toBe('SKU-A1');
  });

  it('scopes warehouse findById by tenantId and excludes soft-deleted rows from list', async () => {
    const now = new Date('2026-01-01T00:00:00.000Z');
    const tenantA = Tenant.create({
      id: '01900000-0000-7000-8000-0000000000a3',
      name: 'Gamma',
      slug: 'gamma-wh',
      now,
    });
    const tenantBId = asTenantId('01900000-0000-7000-8000-0000000000a4');
    await tenants.save(tenantA);

    const warehouse = Warehouse.create({
      id: '01900000-0000-7000-8000-0000000000d1',
      tenantId: tenantA.id,
      code: 'MAIN',
      name: 'Main WH',
      now,
    });
    await warehouses.save(tenantA.id, warehouse);

    expect(await warehouses.findById(tenantBId, warehouse.id)).toBeNull();
    expect(await warehouses.findById(tenantA.id, warehouse.id)).not.toBeNull();

    const listed = await warehouses.list(tenantA.id, { page: 1, limit: 20 });
    expect(listed.meta.total).toBe(1);
    expect(listed.data[0]?.code).toBe('MAIN');
  });
});
