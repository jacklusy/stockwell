import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { GlobalExceptionFilter } from '@/shared/presentation/filters/global-exception.filter';

import { AppModule } from '@/app.module';

import type { App } from 'supertest/types';

type RegisterBody = {
  tenantId: string;
  accessToken: string;
  refreshToken: string;
};

type ErrorBody = {
  error: { message: string; code: string };
};

function asRegisterBody(value: unknown): RegisterBody {
  if (
    typeof value === 'object' &&
    value !== null &&
    'tenantId' in value &&
    'accessToken' in value &&
    'refreshToken' in value &&
    typeof (value as { tenantId: unknown }).tenantId === 'string' &&
    typeof (value as { accessToken: unknown }).accessToken === 'string' &&
    typeof (value as { refreshToken: unknown }).refreshToken === 'string'
  ) {
    return value as RegisterBody;
  }
  throw new Error('Unexpected register response');
}

function asTokens(value: unknown): { accessToken: string; refreshToken: string } {
  if (
    typeof value === 'object' &&
    value !== null &&
    'accessToken' in value &&
    'refreshToken' in value &&
    typeof (value as { accessToken: unknown }).accessToken === 'string' &&
    typeof (value as { refreshToken: unknown }).refreshToken === 'string'
  ) {
    return value as { accessToken: string; refreshToken: string };
  }
  throw new Error('Unexpected token response');
}

function asErrorBody(value: unknown): ErrorBody {
  if (
    typeof value === 'object' &&
    value !== null &&
    'error' in value &&
    typeof value.error === 'object' &&
    (value as { error: { message?: unknown } }).error !== null &&
    typeof (value as { error: { message: unknown } }).error.message === 'string'
  ) {
    return value as ErrorBody;
  }
  throw new Error('Unexpected error response');
}

/**
 * Isolation / auth checks against a running app.
 * Requires DATABASE_URL from .env (docker compose postgres).
 */
describe('Tenant isolation (auth endpoints)', () => {
  let app: INestApplication;
  let server: App;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new GlobalExceptionFilter());
    await app.init();
    server = app.getHttpServer() as App;
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  it('returns 404 (never 403) when listing another tenant memberships', async () => {
    const aRes = await request(server)
      .post('/api/v1/auth/register')
      .send({
        tenantName: 'Tenant A',
        tenantSlug: `tenant-a-${Date.now()}`,
        ownerEmail: `a-${Date.now()}@example.test`,
        ownerPassword: 'CorrectHorseBattery1!',
        ownerFullName: 'Owner A',
      })
      .expect(201);

    const bRes = await request(server)
      .post('/api/v1/auth/register')
      .send({
        tenantName: 'Tenant B',
        tenantSlug: `tenant-b-${Date.now()}`,
        ownerEmail: `b-${Date.now()}@example.test`,
        ownerPassword: 'CorrectHorseBattery1!',
        ownerFullName: 'Owner B',
      })
      .expect(201);

    const a = asRegisterBody(aRes.body);
    const b = asRegisterBody(bRes.body);

    const cross = await request(server)
      .get(`/api/v1/tenants/${b.tenantId}/memberships`)
      .set('Authorization', `Bearer ${a.accessToken}`);

    expect(cross.status).toBe(404);
    expect(cross.status).not.toBe(403);
  });

  it('rejects wrong password without revealing whether the email exists', async () => {
    const email = `ghost-${Date.now()}@example.test`;
    const missing = await request(server)
      .post('/api/v1/auth/login')
      .send({ email, password: 'WrongPassword123!' })
      .expect(401);

    expect(asErrorBody(missing.body).error.message).toBe('Invalid email or password');
  });

  it('revokes the refresh chain when a revoked token is reused', async () => {
    const registered = asRegisterBody(
      (
        await request(server)
          .post('/api/v1/auth/register')
          .send({
            tenantName: 'Tenant Rotate',
            tenantSlug: `tenant-rotate-${Date.now()}`,
            ownerEmail: `rotate-${Date.now()}@example.test`,
            ownerPassword: 'CorrectHorseBattery1!',
            ownerFullName: 'Owner Rotate',
          })
          .expect(201)
      ).body,
    );

    const rotated = asTokens(
      (
        await request(server)
          .post('/api/v1/auth/refresh')
          .send({ refreshToken: registered.refreshToken })
          .expect(200)
      ).body,
    );

    const reuse = await request(server)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: registered.refreshToken })
      .expect(401);

    expect(asErrorBody(reuse.body).error.message).toMatch(/reuse|Invalid refresh/i);

    // The replacement token must also be dead after chain revocation.
    await request(server)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: rotated.refreshToken })
      .expect(401);
  });
});
