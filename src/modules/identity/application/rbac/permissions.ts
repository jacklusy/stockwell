import type { MembershipRoleName } from '@/modules/identity/domain/value-objects/membership-role.vo';

/**
 * Static permission map — deliberate simplification (ADR-0004).
 * No roles/permissions tables.
 */
export const PERMISSIONS = {
  'tenant:read': ['OWNER', 'MANAGER', 'OPERATOR', 'VIEWER'],
  'tenant:manage': ['OWNER'],
  'membership:read': ['OWNER', 'MANAGER', 'OPERATOR', 'VIEWER'],
  'membership:manage': ['OWNER', 'MANAGER'],
  'product:read': ['OWNER', 'MANAGER', 'OPERATOR', 'VIEWER'],
  'product:write': ['OWNER', 'MANAGER', 'OPERATOR'],
  'warehouse:read': ['OWNER', 'MANAGER', 'OPERATOR', 'VIEWER'],
  'warehouse:write': ['OWNER', 'MANAGER'],
  'inventory:read': ['OWNER', 'MANAGER', 'OPERATOR', 'VIEWER'],
  'inventory:write': ['OWNER', 'MANAGER', 'OPERATOR'],
} as const satisfies Record<string, readonly MembershipRoleName[]>;

export type Permission = keyof typeof PERMISSIONS;

export function roleHasPermission(role: MembershipRoleName, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly string[]).includes(role);
}
