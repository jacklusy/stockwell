import { Location } from './location.entity';

describe('Location', () => {
  const now = new Date('2026-01-01T00:00:00.000Z');

  it('creates a pickable location', () => {
    const location = Location.create({
      id: '01900000-0000-7000-8000-0000000000e1',
      tenantId: '01900000-0000-7000-8000-0000000000a1',
      warehouseId: '01900000-0000-7000-8000-0000000000d1',
      code: 'A-01',
      zone: 'ZONE-A',
      now,
    });
    expect(location.isPickable).toBe(true);
    expect(location.zone).toBe('ZONE-A');
    expect(location.warehouseId).toBe('01900000-0000-7000-8000-0000000000d1');
    expect(location.deletedAt).toBeNull();
  });

  it('rejects blank codes', () => {
    expect(() =>
      Location.create({
        id: '1',
        tenantId: '2',
        warehouseId: '3',
        code: ' ',
        now,
      }),
    ).toThrow(/code/);
  });

  it('reconstitutes', () => {
    const location = Location.reconstitute({
      id: '01900000-0000-7000-8000-0000000000e1',
      tenantId: '01900000-0000-7000-8000-0000000000a1',
      warehouseId: '01900000-0000-7000-8000-0000000000d1',
      code: 'A-01',
      zone: null,
      isPickable: false,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
    expect(location.isPickable).toBe(false);
    expect(location.updatedAt).toEqual(now);
  });
});
