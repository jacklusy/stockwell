import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle, minutes } from '@nestjs/throttler';

import { GetMeUseCase } from '@/modules/identity/application/use-cases/get-me/get-me.usecase';
import { ListMembershipsUseCase } from '@/modules/identity/application/use-cases/list-memberships/list-memberships.usecase';
import type { ListMembershipsOutput } from '@/modules/identity/application/use-cases/list-memberships/list-memberships.usecase';
import { LoginUseCase } from '@/modules/identity/application/use-cases/login/login.usecase';
import { RefreshTokenUseCase } from '@/modules/identity/application/use-cases/refresh-token/refresh-token.usecase';
import { RegisterTenantUseCase } from '@/modules/identity/application/use-cases/register-tenant/register-tenant.usecase';
import {
  JwtAuthGuard,
  type AuthenticatedUser,
} from '@/modules/identity/presentation/guards/jwt-auth.guard';
import {
  PermissionsGuard,
  RequirePermissions,
} from '@/modules/identity/presentation/guards/permissions.guard';

import {
  LoginRequestDto,
  LoginResponseDto,
  MeResponseDto,
  MembershipResponseDto,
  RefreshTokenRequestDto,
  RegisterTenantRequestDto,
  RegisterTenantResponseDto,
  AuthTokensResponseDto,
} from '../dto/auth.dto';

@ApiTags('auth')
@Controller()
export class AuthController {
  constructor(
    @Inject(RegisterTenantUseCase)
    private readonly registerTenant: RegisterTenantUseCase,
    @Inject(LoginUseCase) private readonly login: LoginUseCase,
    @Inject(RefreshTokenUseCase) private readonly refresh: RefreshTokenUseCase,
    @Inject(GetMeUseCase) private readonly getMe: GetMeUseCase,
    @Inject(ListMembershipsUseCase)
    private readonly listMemberships: ListMembershipsUseCase,
  ) {}

  @Post('auth/register')
  @Throttle({ default: { limit: 5, ttl: minutes(1) } })
  @ApiOperation({ summary: 'Register a tenant and its owner' })
  @ApiResponse({ status: 201, type: RegisterTenantResponseDto })
  async register(@Body() body: RegisterTenantRequestDto): Promise<RegisterTenantResponseDto> {
    return this.registerTenant.execute(body);
  }

  @Post('auth/login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: minutes(1) } })
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiResponse({ status: 200, type: LoginResponseDto })
  async loginUser(@Body() body: LoginRequestDto): Promise<LoginResponseDto> {
    return this.login.execute(body);
  }

  @Post('auth/refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: minutes(1) } })
  @ApiOperation({ summary: 'Rotate refresh token and issue a new access token' })
  @ApiResponse({ status: 200, type: AuthTokensResponseDto })
  async refreshToken(@Body() body: RefreshTokenRequestDto): Promise<AuthTokensResponseDto> {
    return this.refresh.execute(body);
  }

  @Get('auth/me')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('tenant:read')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Current authenticated principal' })
  @ApiResponse({ status: 200, type: MeResponseDto })
  async me(@Req() req: { user: AuthenticatedUser }): Promise<MeResponseDto> {
    return this.getMe.execute({
      tenantId: req.user.tenantId,
      userId: req.user.userId,
    });
  }

  @Get('tenants/:tenantId/memberships')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('membership:read')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List memberships for the current tenant' })
  @ApiResponse({ status: 200, type: MembershipResponseDto, isArray: true })
  async memberships(
    @Param('tenantId') tenantId: string,
    @Req() req: { user: AuthenticatedUser },
  ): Promise<ListMembershipsOutput> {
    return this.listMemberships.execute({
      tenantId: req.user.tenantId,
      requestedTenantId: tenantId,
    });
  }
}
