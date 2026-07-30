import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterTenantRequestDto {
  @ApiProperty({ example: 'Acme Warehousing' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  tenantName!: string;

  @ApiProperty({ example: 'acme-warehousing' })
  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MinLength(2)
  @MaxLength(64)
  tenantSlug!: string;

  @ApiProperty({ example: 'owner@acme.test' })
  @IsEmail()
  ownerEmail!: string;

  @ApiProperty({ example: 'CorrectHorseBatteryStaple1!' })
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  ownerPassword!: string;

  @ApiProperty({ example: 'Ada Lovelace' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  ownerFullName!: string;
}

export class LoginRequestDto {
  @ApiProperty({ example: 'owner@acme.test' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'CorrectHorseBatteryStaple1!' })
  @IsString()
  @MinLength(1)
  password!: string;

  @ApiPropertyOptional({ example: '0190f0e0-0000-7000-8000-000000000001' })
  @IsOptional()
  @IsUUID()
  tenantId?: string;
}

export class RefreshTokenRequestDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.refresh-token-example',
  })
  @IsString()
  @MinLength(20)
  refreshToken!: string;
}

export class AuthTokensResponseDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.access-token-example',
  })
  accessToken!: string;

  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.refresh-token-example',
  })
  refreshToken!: string;

  @ApiProperty({ example: 900 })
  accessExpiresInSeconds!: number;
}

export class RegisterTenantResponseDto extends AuthTokensResponseDto {
  @ApiProperty({ example: '0190f0e0-0000-7000-8000-000000000001' })
  tenantId!: string;

  @ApiProperty({ example: 'acme-warehousing' })
  tenantSlug!: string;

  @ApiProperty({ example: '0190f0e0-0000-7000-8000-000000000002' })
  userId!: string;

  @ApiProperty({ example: 'owner@acme.test' })
  email!: string;
}

export class LoginResponseDto extends AuthTokensResponseDto {
  @ApiProperty({ example: '0190f0e0-0000-7000-8000-000000000002' })
  userId!: string;

  @ApiProperty({ example: '0190f0e0-0000-7000-8000-000000000001' })
  tenantId!: string;

  @ApiProperty({ example: 'owner@acme.test' })
  email!: string;

  @ApiProperty({ example: 'OWNER' })
  role!: string;
}

export class MeResponseDto {
  @ApiProperty({ example: '0190f0e0-0000-7000-8000-000000000002' })
  userId!: string;

  @ApiProperty({ example: '0190f0e0-0000-7000-8000-000000000001' })
  tenantId!: string;

  @ApiProperty({ example: 'owner@acme.test' })
  email!: string;

  @ApiProperty({ example: 'OWNER' })
  role!: string;

  @ApiProperty({ example: 'Ada Lovelace' })
  fullName!: string;
}

export class MembershipResponseDto {
  @ApiProperty({ example: '0190f0e0-0000-7000-8000-000000000003' })
  id!: string;

  @ApiProperty({ example: '0190f0e0-0000-7000-8000-000000000002' })
  userId!: string;

  @ApiProperty({ example: 'MANAGER' })
  role!: string;

  @ApiProperty({ example: true })
  isActive!: boolean;
}
