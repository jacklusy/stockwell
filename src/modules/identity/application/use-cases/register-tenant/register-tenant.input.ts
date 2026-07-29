export type RegisterTenantInput = {
  readonly tenantName: string;
  readonly tenantSlug: string;
  readonly ownerEmail: string;
  readonly ownerPassword: string;
  readonly ownerFullName: string;
};
