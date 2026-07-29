import { createHash, randomBytes } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

import { CLOCK, ID_GENERATOR, type Clock, type IdGenerator } from '@/shared/application';
import { UnauthorizedError } from '@/shared/application/errors/application-error';
import { asTenantId, asUserId } from '@/shared/domain/branded-ids';

import { APP_CONFIG, type AppConfig } from '@/config/env';

import type {
  AccessTokenClaims,
  IssuedTokens,
  TokenService,
} from '@/modules/identity/application/ports/token-service.port';
import {
  MEMBERSHIP_REPOSITORY,
  type MembershipRepository,
} from '@/modules/identity/domain/repositories/membership.repository';
import {
  REFRESH_TOKEN_REPOSITORY,
  type RefreshTokenRepository,
} from '@/modules/identity/domain/repositories/refresh-token.repository';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '@/modules/identity/domain/repositories/user.repository';
import { isMembershipRole } from '@/modules/identity/domain/value-objects/membership-role.vo';

type JwtPayload = {
  sub: string;
  tenantId: string;
  role: string;
  email: string;
};

@Injectable()
export class JwtTokenService implements TokenService {
  constructor(
    private readonly jwt: JwtService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(REFRESH_TOKEN_REPOSITORY)
    private readonly refreshTokens: RefreshTokenRepository,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(MEMBERSHIP_REPOSITORY) private readonly memberships: MembershipRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
  ) {}

  async issueTokens(claims: AccessTokenClaims): Promise<IssuedTokens> {
    const accessToken = await this.jwt.signAsync(
      {
        sub: claims.sub,
        tenantId: claims.tenantId,
        role: claims.role,
        email: claims.email,
      } satisfies JwtPayload,
      {
        secret: this.config.jwt.accessSecret,
        expiresIn: this.config.jwt.accessTtlSeconds,
        issuer: this.config.jwt.issuer,
        audience: this.config.jwt.audience,
      },
    );

    const rawRefresh = randomBytes(48).toString('base64url');
    const now = this.clock.now();
    const expiresAt = new Date(now.getTime() + this.config.jwt.refreshTtlSeconds * 1000);

    await this.refreshTokens.save({
      id: this.ids.generate(),
      userId: claims.sub,
      tokenHash: this.hashToken(rawRefresh),
      expiresAt,
      revokedAt: null,
      replacedById: null,
      createdAt: now,
    });

    return {
      accessToken,
      refreshToken: rawRefresh,
      accessExpiresInSeconds: this.config.jwt.accessTtlSeconds,
    };
  }

  async verifyAccessToken(token: string): Promise<AccessTokenClaims> {
    try {
      const payload = await this.jwt.verifyAsync<JwtPayload>(token, {
        secret: this.config.jwt.accessSecret,
        issuer: this.config.jwt.issuer,
        audience: this.config.jwt.audience,
      });

      if (!isMembershipRole(payload.role)) {
        throw new UnauthorizedError('Invalid access token');
      }

      return {
        sub: asUserId(payload.sub),
        tenantId: asTenantId(payload.tenantId),
        role: payload.role,
        email: payload.email,
      };
    } catch {
      throw new UnauthorizedError('Invalid or expired access token');
    }
  }

  async rotateRefreshToken(rawRefreshToken: string): Promise<IssuedTokens> {
    const now = this.clock.now();
    const hash = this.hashToken(rawRefreshToken);
    const existing = await this.refreshTokens.findByHash(hash);

    if (!existing) {
      throw new UnauthorizedError('Invalid refresh token');
    }

    if (existing.revokedAt !== null) {
      // Reuse of a revoked token → revoke the entire chain (theft signal).
      await this.refreshTokens.revokeChainFrom(existing.id, now);
      throw new UnauthorizedError('Refresh token reuse detected');
    }

    if (existing.expiresAt.getTime() <= now.getTime()) {
      throw new UnauthorizedError('Refresh token expired');
    }

    const user = await this.users.findById(existing.userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedError('Invalid refresh token');
    }

    const memberships = await this.memberships.findActiveByUserId(user.id);
    const membership = memberships[0];
    if (!membership) {
      throw new UnauthorizedError('Invalid refresh token');
    }

    const replacementId = this.ids.generate();
    const rawRefresh = randomBytes(48).toString('base64url');
    const expiresAt = new Date(now.getTime() + this.config.jwt.refreshTtlSeconds * 1000);

    // Insert the replacement first so the self-FK on replaced_by_id is valid.
    await this.refreshTokens.save({
      id: replacementId,
      userId: user.id,
      tokenHash: this.hashToken(rawRefresh),
      expiresAt,
      revokedAt: null,
      replacedById: null,
      createdAt: now,
    });

    await this.refreshTokens.save({
      ...existing,
      revokedAt: now,
      replacedById: replacementId,
    });

    const accessToken = await this.jwt.signAsync(
      {
        sub: user.id,
        tenantId: membership.tenantId,
        role: membership.role.value,
        email: user.email.value,
      } satisfies JwtPayload,
      {
        secret: this.config.jwt.accessSecret,
        expiresIn: this.config.jwt.accessTtlSeconds,
        issuer: this.config.jwt.issuer,
        audience: this.config.jwt.audience,
      },
    );

    return {
      accessToken,
      refreshToken: rawRefresh,
      accessExpiresInSeconds: this.config.jwt.accessTtlSeconds,
    };
  }

  private hashToken(raw: string): string {
    return createHash('sha256').update(raw).digest('hex');
  }
}
