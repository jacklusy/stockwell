export abstract class DomainEvent {
  public readonly occurredAt: Date;

  protected constructor(
    public readonly eventName: string,
    public readonly aggregateId: string,
    occurredAt: Date,
  ) {
    this.occurredAt = occurredAt;
  }
}
