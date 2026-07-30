export type LoginInput = {
  readonly email: string;
  readonly password: string;
  /** Optional: when the user belongs to multiple tenants. */
  readonly tenantId?: string;
};
