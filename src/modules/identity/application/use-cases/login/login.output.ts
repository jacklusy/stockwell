export type LoginOutput = {
  readonly userId: string;
  readonly tenantId: string;
  readonly email: string;
  readonly role: string;
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly accessExpiresInSeconds: number;
};
