import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  CLOCK,
  ID_GENERATOR,
  TRANSACTION_MANAGER,
  type Clock,
  type IdGenerator,
  type TransactionManager,
} from '@/shared/application';
import { SharedModule } from '@/shared/shared.module';

import { APP_CONFIG, AppConfigModule, type AppConfig } from '@/config/env';

import { PASSWORD_HASHER } from './application/ports/password-hasher.port';
import { TOKEN_SERVICE } from './application/ports/token-service.port';
import { GetMeUseCase } from './application/use-cases/get-me/get-me.usecase';
import { ListMembershipsUseCase } from './application/use-cases/list-memberships/list-memberships.usecase';
import { LoginUseCase } from './application/use-cases/login/login.usecase';
import { RefreshTokenUseCase } from './application/use-cases/refresh-token/refresh-token.usecase';
import { RegisterTenantUseCase } from './application/use-cases/register-tenant/register-tenant.usecase';
import { MEMBERSHIP_REPOSITORY } from './domain/repositories/membership.repository';
import { REFRESH_TOKEN_REPOSITORY } from './domain/repositories/refresh-token.repository';
import { TENANT_REPOSITORY } from './domain/repositories/tenant.repository';
import { USER_REPOSITORY } from './domain/repositories/user.repository';
import { JwtTokenService } from './infrastructure/auth/jwt-token.service';
import { Argon2PasswordHasher } from './infrastructure/crypto/argon2-password-hasher';
import { MembershipOrmEntity } from './infrastructure/persistence/entities/membership.orm-entity';
import { RefreshTokenOrmEntity } from './infrastructure/persistence/entities/refresh-token.orm-entity';
import { TenantOrmEntity } from './infrastructure/persistence/entities/tenant.orm-entity';
import { UserOrmEntity } from './infrastructure/persistence/entities/user.orm-entity';
import { TypeOrmMembershipRepository } from './infrastructure/persistence/repositories/typeorm-membership.repository';
import { TypeOrmRefreshTokenRepository } from './infrastructure/persistence/repositories/typeorm-refresh-token.repository';
import { TypeOrmTenantRepository } from './infrastructure/persistence/repositories/typeorm-tenant.repository';
import { TypeOrmUserRepository } from './infrastructure/persistence/repositories/typeorm-user.repository';
import { AuthController } from './presentation/controllers/auth.controller';
import { JwtAuthGuard } from './presentation/guards/jwt-auth.guard';
import { PermissionsGuard } from './presentation/guards/permissions.guard';

@Module({
  imports: [
    AppConfigModule,
    SharedModule,
    TypeOrmModule.forFeature([
      TenantOrmEntity,
      UserOrmEntity,
      MembershipOrmEntity,
      RefreshTokenOrmEntity,
    ]),
    JwtModule.registerAsync({
      imports: [AppConfigModule],
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => ({
        secret: config.jwt.accessSecret,
        signOptions: {
          issuer: config.jwt.issuer,
          audience: config.jwt.audience,
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    { provide: TENANT_REPOSITORY, useClass: TypeOrmTenantRepository },
    { provide: USER_REPOSITORY, useClass: TypeOrmUserRepository },
    { provide: MEMBERSHIP_REPOSITORY, useClass: TypeOrmMembershipRepository },
    { provide: REFRESH_TOKEN_REPOSITORY, useClass: TypeOrmRefreshTokenRepository },
    { provide: PASSWORD_HASHER, useClass: Argon2PasswordHasher },
    { provide: TOKEN_SERVICE, useClass: JwtTokenService },
    JwtAuthGuard,
    PermissionsGuard,
    {
      provide: RegisterTenantUseCase,
      useFactory: (
        tenants: TypeOrmTenantRepository,
        users: TypeOrmUserRepository,
        memberships: TypeOrmMembershipRepository,
        hasher: Argon2PasswordHasher,
        tokens: JwtTokenService,
        tx: TransactionManager,
        clock: Clock,
        ids: IdGenerator,
      ) => new RegisterTenantUseCase(tenants, users, memberships, hasher, tokens, tx, clock, ids),
      inject: [
        TENANT_REPOSITORY,
        USER_REPOSITORY,
        MEMBERSHIP_REPOSITORY,
        PASSWORD_HASHER,
        TOKEN_SERVICE,
        TRANSACTION_MANAGER,
        CLOCK,
        ID_GENERATOR,
      ],
    },
    {
      provide: LoginUseCase,
      useFactory: (
        users: TypeOrmUserRepository,
        memberships: TypeOrmMembershipRepository,
        hasher: Argon2PasswordHasher,
        tokens: JwtTokenService,
        tx: TransactionManager,
        clock: Clock,
      ) => new LoginUseCase(users, memberships, hasher, tokens, tx, clock),
      inject: [
        USER_REPOSITORY,
        MEMBERSHIP_REPOSITORY,
        PASSWORD_HASHER,
        TOKEN_SERVICE,
        TRANSACTION_MANAGER,
        CLOCK,
      ],
    },
    {
      provide: RefreshTokenUseCase,
      useFactory: (tokens: JwtTokenService) => new RefreshTokenUseCase(tokens),
      inject: [TOKEN_SERVICE],
    },
    {
      provide: GetMeUseCase,
      useFactory: (users: TypeOrmUserRepository, memberships: TypeOrmMembershipRepository) =>
        new GetMeUseCase(users, memberships),
      inject: [USER_REPOSITORY, MEMBERSHIP_REPOSITORY],
    },
    {
      provide: ListMembershipsUseCase,
      useFactory: (memberships: TypeOrmMembershipRepository) =>
        new ListMembershipsUseCase(memberships),
      inject: [MEMBERSHIP_REPOSITORY],
    },
  ],
  exports: [TOKEN_SERVICE, JwtAuthGuard, PermissionsGuard, MEMBERSHIP_REPOSITORY],
})
export class IdentityModule {}
