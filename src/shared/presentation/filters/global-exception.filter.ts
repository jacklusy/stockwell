import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus, Logger } from '@nestjs/common';

import { getRequestContext } from '@/shared/application/context/request-context';
import {
  ApplicationError,
  ConflictError,
  ConcurrencyConflictError,
  ForbiddenError,
  IdempotencyKeyReuseError,
  NotFoundError,
  UnauthorizedError,
  ValidationAppError,
} from '@/shared/application/errors/application-error';
import { InfrastructureError } from '@/shared/application/errors/infrastructure-error';
import { DomainError } from '@/shared/domain/domain-error';

import type { Response } from 'express';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const correlationId = getRequestContext()?.correlationId ?? 'unknown';
    const timestamp = new Date().toISOString();

    response.setHeader('X-Correlation-Id', correlationId);

    if (exception instanceof DomainError || exception instanceof ApplicationError) {
      const status = mapStatus(exception);
      response.status(status).json({
        error: {
          code: exception.code,
          message: exception.message,
          details: exception.details,
          correlationId,
          timestamp,
        },
      });
      return;
    }

    if (exception instanceof InfrastructureError) {
      this.logger.error(
        { err: exception, correlationId },
        'Infrastructure failure',
      );
      response.status(HttpStatus.SERVICE_UNAVAILABLE).json({
        error: {
          code: exception.code,
          message: 'A dependent service is temporarily unavailable',
          details: [],
          correlationId,
          timestamp,
        },
      });
      return;
    }

    if (isHttpException(exception)) {
      const status = exception.getStatus();
      const body = exception.getResponse();

      // Keep Terminus readiness JSON for orchestrators (status code still 503).
      if (status === 503 && isHealthCheckResult(body)) {
        response.status(status).json(body);
        return;
      }

      const message =
        typeof body === 'string'
          ? body
          : typeof body === 'object' && body !== null && 'message' in body
            ? formatHttpMessage(body.message)
            : 'Request failed';

      response.status(status).json({
        error: {
          code:
            status === 400
              ? 'VALIDATION_ERROR'
              : status === 429
                ? 'RATE_LIMIT_EXCEEDED'
                : 'HTTP_ERROR',
          message,
          details: [],
          correlationId,
          timestamp,
        },
      });
      return;
    }

    this.logger.error(
      { err: exception, correlationId },
      'Unhandled exception',
    );

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
        details: [],
        correlationId,
        timestamp,
      },
    });
  }
}

function formatHttpMessage(message: unknown): string {
  if (typeof message === 'string') {
    return message;
  }
  if (Array.isArray(message)) {
    return message.map(String).join('; ');
  }
  return 'Request failed';
}

function mapStatus(error: DomainError | ApplicationError): number {
  if (error instanceof UnauthorizedError || error.code === 'UNAUTHORIZED') {
    return HttpStatus.UNAUTHORIZED;
  }
  if (error instanceof ForbiddenError || error.code === 'FORBIDDEN') {
    return HttpStatus.FORBIDDEN;
  }
  if (error instanceof NotFoundError || error.code === 'NOT_FOUND') {
    return HttpStatus.NOT_FOUND;
  }
  if (
    error instanceof ConflictError ||
    error instanceof ConcurrencyConflictError ||
    error.code === 'CONFLICT' ||
    error.code === 'CONCURRENCY_CONFLICT'
  ) {
    return HttpStatus.CONFLICT;
  }
  if (error instanceof IdempotencyKeyReuseError || error.code === 'IDEMPOTENCY_KEY_REUSED') {
    return HttpStatus.UNPROCESSABLE_ENTITY;
  }
  if (error instanceof ValidationAppError || error.code === 'VALIDATION_ERROR') {
    return HttpStatus.BAD_REQUEST;
  }
  if (error instanceof DomainError) {
    return HttpStatus.UNPROCESSABLE_ENTITY;
  }
  return HttpStatus.BAD_REQUEST;
}

function isHealthCheckResult(body: unknown): boolean {
  if (typeof body !== 'object' || body === null) {
    return false;
  }
  if (!('status' in body) || !('details' in body)) {
    return false;
  }
  const status = (body as { status: unknown }).status;
  return status === 'ok' || status === 'error' || status === 'shutting_down';
}

function isHttpException(
  error: unknown,
): error is { getStatus: () => number; getResponse: () => unknown } {
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as { getStatus?: unknown }).getStatus === 'function' &&
    typeof (error as { getResponse?: unknown }).getResponse === 'function'
  );
}
