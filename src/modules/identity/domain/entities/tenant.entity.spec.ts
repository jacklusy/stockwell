import { Tenant } from './tenant.entity';

describe('Tenant', () => {
  const now = new Date('2026-01-01T00:00:00.000Z');

  it('creates an active tenant and can suspend/activate', () => {
    const tenant = Tenant.create({
      id: '01900000-0000-7000-8000-0000000000a1',
      name: 'Acme',
      slug: 'acme',
      now,
    });
    expect(tenant.status).toBe('active');
    expect(tenant.slug.value).toBe('acme');

    const later = new Date('2026-01-02T00:00:00.000Z');
    tenant.suspend(later);
    expect(tenant.status).toBe('suspended');
    tenant.activate(later);
    expect(tenant.status).toBe('active');
  });

  it('rejects empty names', () => {
    expect(() =>
      Tenant.create({ id: '1', name: '  ', slug: 'acme', now }),
    ).toThrow(/name/);
  });

  it('reconstitutes', () => {
    const tenant = Tenant.reconstitute({
      id: '01900000-0000-7000-8000-0000000000a1',
      name: 'Acme',
      slug: 'acme',
      status: 'suspended',
      createdAt: now,
      updatedAt: now,
    });
    expect(tenant.status).toBe('suspended');
    expect(tenant.name).toBe('Acme');
    expect(tenant.updatedAt).toEqual(now);
  });
});
