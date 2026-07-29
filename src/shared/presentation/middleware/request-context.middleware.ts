import { randomUUID } from 'node:crypto';

import { runWithContext } from '@/shared/application/context/request-context';

import type { NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

/**
 * Opens the AsyncLocalStorage scope for the lifetime of the request.
 * Tenant/user are filled later by JwtAuthGuard from the validated JWT only.
 */
export class RequestContextMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const inbound = req.header('x-correlation-id');
    const correlationId = inbound && inbound.trim().length > 0 ? inbound.trim() : randomUUID();

    req.headers['x-correlation-id'] = correlationId;
    res.setHeader('X-Correlation-Id', correlationId);

    runWithContext({ correlationId }, () => {
      next();
    });
  }
}
