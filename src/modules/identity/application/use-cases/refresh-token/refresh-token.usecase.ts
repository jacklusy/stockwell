import type { UseCase } from '@/shared/application/use-case';

import {
  TOKEN_SERVICE,
  type TokenService,
} from '@/modules/identity/application/ports/token-service.port';

export type RefreshTokenInput = {
  readonly refreshToken: string;
};

export type RefreshTokenOutput = {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly accessExpiresInSeconds: number;
};

export class RefreshTokenUseCase implements UseCase<RefreshTokenInput, RefreshTokenOutput> {
  constructor(private readonly tokens: TokenService) {}

  static inject = [TOKEN_SERVICE] as const;

  async execute(input: RefreshTokenInput): Promise<RefreshTokenOutput> {
    const issued = await this.tokens.rotateRefreshToken(input.refreshToken);
    return {
      accessToken: issued.accessToken,
      refreshToken: issued.refreshToken,
      accessExpiresInSeconds: issued.accessExpiresInSeconds,
    };
  }
}
