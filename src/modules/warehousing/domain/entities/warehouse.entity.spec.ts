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
    expect(warehouse.address?.city).toBe('Leeds');
    expect(warehouse.deletedAt).toBeNull();
    expect(warehouse.tenantId).toBe('01900000-0000-7000-8000-0000000000a1');
  });

  it('rejects blank code/name', () => {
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
  });

  it('reconstitutes', () => {
    const warehouse = Warehouse.reconstitute({
      id: '01900000-0000-7000-8000-0000000000d1',
      tenantId: '01900000-0000-7000-8000-0000000000a1',
      code: 'MAIN',
      name: 'Main',
      address: null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
    expect(warehouse.code).toBe('MAIN');
    expect(warehouse.updatedAt).toEqual(now);
  });
});
