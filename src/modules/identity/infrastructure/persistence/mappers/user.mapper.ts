import { User as UserEntity } from '@/modules/identity/domain/entities/user.entity';
import type { User } from '@/modules/identity/domain/entities/user.entity';

import { UserOrmEntity } from '../entities/user.orm-entity';

export class UserMapper {
  static toDomain(orm: UserOrmEntity): User {
    return UserEntity.reconstitute({
      id: orm.id,
      email: orm.email,
      passwordHash: orm.passwordHash,
      fullName: orm.fullName,
      isActive: orm.isActive,
      lastLoginAt: orm.lastLoginAt,
      createdAt: orm.createdAt,
      updatedAt: orm.updatedAt,
    });
  }

  static toOrm(domain: User): UserOrmEntity {
    const orm = new UserOrmEntity();
    orm.id = domain.id;
    orm.email = domain.email.value;
    orm.passwordHash = domain.passwordHash;
    orm.fullName = domain.fullName;
    orm.isActive = domain.isActive;
    orm.lastLoginAt = domain.lastLoginAt;
    orm.createdAt = domain.createdAt;
    orm.updatedAt = domain.updatedAt;
    return orm;
  }
}
