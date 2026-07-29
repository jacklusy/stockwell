import { Entity } from './entity';

import type { DomainEvent } from './domain-event';

export abstract class AggregateRoot<TId extends string = string> extends Entity<TId> {
  private readonly _domainEvents: DomainEvent[] = [];

  protected addDomainEvent(event: DomainEvent): void {
    this._domainEvents.push(event);
  }

  pullDomainEvents(): readonly DomainEvent[] {
    const events = [...this._domainEvents];
    this._domainEvents.length = 0;
    return events;
  }

  get domainEvents(): readonly DomainEvent[] {
    return this._domainEvents;
  }
}
