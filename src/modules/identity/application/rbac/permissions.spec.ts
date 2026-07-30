import { roleHasPermission } from './permissions';

describe('permissions map', () => {
  it('denies VIEWER mutation permissions', () => {
    expect(roleHasPermission('VIEWER', 'inventory:write')).toBe(false);
    expect(roleHasPermission('VIEWER', 'product:write')).toBe(false);
    expect(roleHasPermission('VIEWER', 'inventory:read')).toBe(true);
  });

  it('denies OPERATOR user-management permissions', () => {
    expect(roleHasPermission('OPERATOR', 'membership:manage')).toBe(false);
    expect(roleHasPermission('OPERATOR', 'tenant:manage')).toBe(false);
    expect(roleHasPermission('OPERATOR', 'inventory:write')).toBe(true);
  });
});
