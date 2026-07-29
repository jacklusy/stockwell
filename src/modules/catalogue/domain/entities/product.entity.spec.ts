import { Product } from './product.entity';

describe('Product', () => {
  const now = new Date('2026-01-01T00:00:00.000Z');

  it('creates an active product', () => {
    const product = Product.create({
      id: '01900000-0000-7000-8000-0000000000f1',
      tenantId: '01900000-0000-7000-8000-0000000000a1',
      sku: 'SKU-1',
      name: 'Widget',
      unitOfMeasure: 'EACH',
      reorderPoint: 10,
      now,
    });

    expect(product.sku).toBe('SKU-1');
    expect(product.name).toBe('Widget');
    expect(product.unitOfMeasure).toBe('EACH');
    expect(product.isActive).toBe(true);
    expect(product.reorderPoint).toBe(10);
    expect(product.deletedAt).toBeNull();
    expect(product.updatedAt).toEqual(now);
  });

  it('rejects invalid sku, name, and reorder point', () => {
    expect(() =>
      Product.create({
        id: '1',
        tenantId: '2',
        sku: '',
        name: 'X',
        unitOfMeasure: 'EACH',
        now,
      }),
    ).toThrow(/SKU/);

    expect(() =>
      Product.create({
        id: '1',
        tenantId: '2',
        sku: 'SKU',
        name: '',
        unitOfMeasure: 'EACH',
        now,
      }),
    ).toThrow(/name/);

    expect(() =>
      Product.create({
        id: '1',
        tenantId: '2',
        sku: 'SKU',
        name: 'X',
        unitOfMeasure: 'EACH',
        reorderPoint: -1,
        now,
      }),
    ).toThrow(/Reorder/);
  });

  it('reconstitutes including soft-deleted state', () => {
    const restored = Product.reconstitute({
      id: '01900000-0000-7000-8000-0000000000f1',
      tenantId: '01900000-0000-7000-8000-0000000000a1',
      sku: 'SKU-1',
      name: 'Widget',
      unitOfMeasure: 'KG',
      reorderPoint: null,
      isActive: false,
      createdAt: now,
      updatedAt: now,
      deletedAt: now,
    });
    expect(restored.deletedAt).toEqual(now);
    expect(restored.tenantId).toBe('01900000-0000-7000-8000-0000000000a1');
  });
});
