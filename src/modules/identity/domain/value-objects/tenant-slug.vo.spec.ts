import { TenantSlug } from './tenant-slug.vo';

describe('TenantSlug', () => {
  it('normalises and accepts valid slugs', () => {
    expect(TenantSlug.create(' Acme-Warehousing ').value).toBe('acme-warehousing');
  });

  it('rejects invalid slugs', () => {
    expect(() => TenantSlug.create('A')).toThrow();
    expect(() => TenantSlug.create('Bad_Slug')).toThrow();
    expect(() => TenantSlug.create('-leading')).toThrow();
  });
});
