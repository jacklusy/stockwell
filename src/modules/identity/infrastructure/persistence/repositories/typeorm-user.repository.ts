import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import type { UserId } from '@/shared/domain/branded-ids';
import { getCurrentEntityManager } from '@/shared/infrastructure/persistence/typeorm-transaction-manager';

import type { User } from '@/modules/identity/domain/entities/user.entity';
import type { UserRepository } from '@/modules/identity/domain/repositories/user.repository';

import { UserOrmEntity } from '../entities/user.orm-entity';
import { UserMapper } from '../mappers/user.mapper';

@Injectable()
export class TypeOrmUserRepository implements UserRepository {
  constructor(
    @InjectRepository(UserOrmEntity)
    private readonly repo: Repository<UserOrmEntity>,
  ) {}

  private get repository(): Repository<UserOrmEntity> {
    return getCurrentEntityManager()?.getRepository(UserOrmEntity) ?? this.repo;
  }

  async save(user: User): Promise<void> {
    await this.repository.save(UserMapper.toOrm(user));
  }

  async findById(id: UserId): Promise<User | null> {
    const row = await this.repository.findOne({ where: { id } });
    return row ? UserMapper.toDomain(row) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const row = await this.repository.findOne({ where: { email: email.toLowerCase() } });
    return row ? UserMapper.toDomain(row) : null;
  }
}
