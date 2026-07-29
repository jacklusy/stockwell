import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import type { Request } from 'express';
import type { Observable } from 'rxjs';

export const IDEMPOTENCY_REQUIRED_KEY = 'idempotencyRequired';
export const RequireIdempotencyKey = () => SetMetadata(IDEMPOTENCY_REQUIRED_KEY, true);

/**
 * Ensures mutating inventory routes carry Idempotency-Key.
 * Persistence and claim semantics live in the use case (same DB transaction).
 */
@Injectable()
export class IdempotencyKeyInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const required = this.reflector.getAllAndOverride<boolean>(IDEMPOTENCY_REQUIRED_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!required) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<Request>();
    const header = request.header('idempotency-key');
    if (!header || header.trim().length === 0) {
      throw new BadRequestException('Idempotency-Key header is required');
    }

    return next.handle();
  }
}
