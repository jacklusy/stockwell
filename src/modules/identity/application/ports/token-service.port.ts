import type { TenantId, UserId } from '@/shared/domain/branded-ids';

import type { MembershipRoleName } from '@/modules/identity/domain/value-objects/membership-role.vo';

export type AccessTokenClaims = {
  readonly sub: UserId;
  readonly tenantId: TenantId;
  readonly role: MembershipRoleName;
  readonly email: string;
};

export type IssuedTokens = {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly accessExpiresInSeconds: number;
};

export const TOKEN_SERVICE = Symbol('TOKEN_SERVICE');

export interface TokenService {
  issueTokens(claims: AccessTokenClaims): Promise<IssuedTokens>;
  verifyAccessToken(token: string): Promise<AccessTokenClaims>;
  rotateRefreshToken(rawRefreshToken: string): Promise<IssuedTokens>;
}
