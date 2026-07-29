import { asUserId, type UserId } from '@/shared/domain/branded-ids';
import { Entity } from '@/shared/domain/entity';

import { Email } from '../value-objects/email.vo';

export class User extends Entity<UserId> {
  private constructor(
    id: UserId,
    private readonly _email: Email,
    private _passwordHash: string,
    private _fullName: string,
    private _isActive: boolean,
    private _lastLoginAt: Date | null,
    public readonly createdAt: Date,
    private _updatedAt: Date,
  ) {
    super(id);
  }

  static create(params: {
    id: string;
    email: string;
    passwordHash: string;
    fullName: string;
    now: Date;
  }): User {
    const fullName = params.fullName.trim();
    if (fullName.length < 1 || fullName.length > 200) {
      throw new Error('Full name must be between 1 and 200 characters');
    }
    if (!params.passwordHash) {
      throw new Error('Password hash is required');
    }

    return new User(
      asUserId(params.id),
      Email.create(params.email),
      params.passwordHash,
      fullName,
      true,
      null,
      params.now,
      params.now,
    );
  }

  static reconstitute(params: {
    id: string;
    email: string;
    passwordHash: string;
    fullName: string;
    isActive: boolean;
    lastLoginAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }): User {
    return new User(
      asUserId(params.id),
      Email.create(params.email),
      params.passwordHash,
      params.fullName,
      params.isActive,
      params.lastLoginAt,
      params.createdAt,
      params.updatedAt,
    );
  }

  get email(): Email {
    return this._email;
  }

  /** Never serialize this into API responses or logs. */
  get passwordHash(): string {
    return this._passwordHash;
  }

  get fullName(): string {
    return this._fullName;
  }

  get isActive(): boolean {
    return this._isActive;
  }

  get lastLoginAt(): Date | null {
    return this._lastLoginAt;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  recordLogin(now: Date): void {
    this._lastLoginAt = now;
    this._updatedAt = now;
  }

  deactivate(now: Date): void {
    this._isActive = false;
    this._updatedAt = now;
  }
}
