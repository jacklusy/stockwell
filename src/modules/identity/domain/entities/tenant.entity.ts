import { asTenantId, type TenantId } from '@/shared/domain/branded-ids';
import { Entity } from '@/shared/domain/entity';

import { TenantSlug } from '../value-objects/tenant-slug.vo';

export type TenantStatus = 'active' | 'suspended';

export class Tenant extends Entity<TenantId> {
  private constructor(
    id: TenantId,
    private _name: string,
    private readonly _slug: TenantSlug,
    private _status: TenantStatus,
    public readonly createdAt: Date,
    private _updatedAt: Date,
  ) {
    super(id);
  }

  static create(params: { id: string; name: string; slug: string; now: Date }): Tenant {
    const name = params.name.trim();
    if (name.length < 1 || name.length > 200) {
      throw new Error('Tenant name must be between 1 and 200 characters');
    }

    return new Tenant(
      asTenantId(params.id),
      name,
      TenantSlug.create(params.slug),
      'active',
      params.now,
      params.now,
    );
  }

  static reconstitute(params: {
    id: string;
    name: string;
    slug: string;
    status: TenantStatus;
    createdAt: Date;
    updatedAt: Date;
  }): Tenant {
    return new Tenant(
      asTenantId(params.id),
      params.name,
      TenantSlug.create(params.slug),
      params.status,
      params.createdAt,
      params.updatedAt,
    );
  }

  get name(): string {
    return this._name;
  }

  get slug(): TenantSlug {
    return this._slug;
  }

  get status(): TenantStatus {
    return this._status;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  suspend(now: Date): void {
    this._status = 'suspended';
    this._updatedAt = now;
  }

  activate(now: Date): void {
    this._status = 'active';
    this._updatedAt = now;
  }
}
