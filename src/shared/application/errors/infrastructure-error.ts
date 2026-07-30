export class InfrastructureError extends Error {
  readonly code = 'INFRASTRUCTURE_ERROR';

  constructor(
    message: string,
    public readonly details: ReadonlyArray<{ field?: string; issue: string }> = [],
  ) {
    super(message);
    this.name = new.target.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
