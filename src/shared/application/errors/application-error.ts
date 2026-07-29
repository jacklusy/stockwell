export abstract class ApplicationError extends Error {
  abstract readonly code: string;

  constructor(
    message: string,
    public readonly details: ReadonlyArray<{ field?: string; issue: string }> = [],
  ) {
    super(message);
    this.name = new.target.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class NotFoundError extends ApplicationError {
  readonly code = 'NOT_FOUND';
}

export class ConflictError extends ApplicationError {
  readonly code = 'CONFLICT';
}

export class UnauthorizedError extends ApplicationError {
  readonly code = 'UNAUTHORIZED';
}

export class ForbiddenError extends ApplicationError {
  readonly code = 'FORBIDDEN';
}

export class ValidationAppError extends ApplicationError {
  readonly code = 'VALIDATION_ERROR';
}

export class ConcurrencyConflictError extends ApplicationError {
  readonly code = 'CONCURRENCY_CONFLICT';
}

export class IdempotencyKeyReuseError extends ApplicationError {
  readonly code = 'IDEMPOTENCY_KEY_REUSED';
}
