import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';

import { bindAuthToContext } from '@/shared/application/context/request-context';
import { UnauthorizedError } from '@/shared/application/errors/application-error';

import {
  TOKEN_SERVICE,
  type TokenService,
} from '@/modules/identity/application/ports/token-service.port';

import type { Request } from 'express';

export type AuthenticatedUser = {
  userId: string;
  tenantId: string;
  role: string;
  email: string;
};

type AuthedRequest = Request & { user?: AuthenticatedUser };

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(@Inject(TOKEN_SERVICE) private readonly tokens: TokenService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing bearer token');
    }

    const token = header.slice('Bearer '.length).trim();
    const claims = await this.tokens.verifyAccessToken(token);

    request.user = {
      userId: claims.sub,
      tenantId: claims.tenantId,
      role: claims.role,
      email: claims.email,
    };

    // Tenant resolved only from validated JWT — never from header, query, or body.
    bindAuthToContext({
      tenantId: claims.tenantId,
      userId: claims.sub,
      role: claims.role,
    });

    return true;
  }
}
