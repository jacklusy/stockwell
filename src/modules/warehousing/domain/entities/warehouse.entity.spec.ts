import { Warehouse } from './warehouse.entity';

describe('Warehouse', () => {
  const now = new Date('2026-01-01T00:00:00.000Z');

  it('creates an active warehouse', () => {
    const warehouse = Warehouse.create({
      id: '01900000-0000-7000-8000-0000000000d1',
      tenantId: '01900000-0000-7000-8000-0000000000a1',
      code: 'MAIN',
      name: 'Main',
      address: { line1: '1 Dock', city: 'Leeds', country: 'GB' },
      now,
    });
    expect(warehouse.isActive).toBe(true);
    expect(warehouse.code).toBe('MAIN');
    expect(warehouse.name).toBe('Main');
    expect(warehouse.address?.city).toBe('Leeds');
    expect(warehouse.deletedAt).toBeNull();
    expect(warehouse.updatedAt).toEqual(now);
    expect(warehouse.createdAt).toEqual(now);
    expect(warehouse.tenantId).toBe('01900000-0000-7000-8000-0000000000a1');
  });

  it('rejects blank code/name and overlong values', () => {
    expect(() =>
      Warehouse.create({
        id: '1',
        tenantId: '2',
        code: '',
        name: 'X',
        now,
      }),
    ).toThrow(/code/);
    expect(() =>
      Warehouse.create({
        id: '1',
        tenantId: '2',
        code: 'MAIN',
        name: '',
        now,
      }),
    ).toThrow(/name/);
    expect(() =>
      Warehouse.create({
        id: '1',
        tenantId: '2',
        code: 'c'.repeat(65),
        name: 'X',
        now,
      }),
    ).toThrow(/code/);
    expect(() =>
      Warehouse.create({
        id: '1',
        tenantId: '2',
        code: 'MAIN',
        name: 'n'.repeat(201),
        now,
      }),
    ).toThrow(/name/);
  });

  it('reconstitutes including soft-deleted rows', () => {
    const deletedAt = new Date('2026-02-01T00:00:00.000Z');
    const warehouse = Warehouse.reconstitute({
      id: '01900000-0000-7000-8000-0000000000d1',
      tenantId: '01900000-0000-7000-8000-0000000000a1',
      code: 'MAIN',
      name: 'Main',
      address: null,
      isActive: false,
      createdAt: now,
      updatedAt: now,
      deletedAt,
    });
    expect(warehouse.code).toBe('MAIN');
    expect(warehouse.name).toBe('Main');
    expect(warehouse.isActive).toBe(false);
    expect(warehouse.address).toBeNull();
    expect(warehouse.deletedAt).toEqual(deletedAt);
    expect(warehouse.updatedAt).toEqual(now);
    expect(warehouse.tenantId).toBe('01900000-0000-7000-8000-0000000000a1');
  });
});
