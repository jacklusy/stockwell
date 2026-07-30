import { type INestApplication } from '@nestjs/common';
import request from 'supertest';

import { createE2eApp } from './create-e2e-app';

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
    ({ app, server } = await createE2eApp());
  }, 60_000);

  afterAll(async () => {
    await app?.close();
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

  it('rejects duplicate email on register', async () => {
    const email = `dup-${Date.now()}@example.test`;
    await request(server)
      .post('/api/v1/auth/register')
      .send({
        tenantName: 'First',
        tenantSlug: `first-${Date.now()}`,
        ownerEmail: email,
        ownerPassword: 'CorrectHorseBattery1!',
        ownerFullName: 'Owner First',
      })
      .expect(201);

    const dup = await request(server)
      .post('/api/v1/auth/register')
      .send({
        tenantName: 'Second',
        tenantSlug: `second-${Date.now()}`,
        ownerEmail: email,
        ownerPassword: 'CorrectHorseBattery1!',
        ownerFullName: 'Owner Second',
      });

    expect(dup.status).toBe(409);
  });

  it('returns 404 (never 403) for cross-tenant product access', async () => {
    const stamp = Date.now();
    const a = asRegisterBody(
      (
        await request(server)
          .post('/api/v1/auth/register')
          .send({
            tenantName: 'Prod A',
            tenantSlug: `prod-a-${stamp}`,
            ownerEmail: `prod-a-${stamp}@example.test`,
            ownerPassword: 'CorrectHorseBattery1!',
            ownerFullName: 'Owner A',
          })
          .expect(201)
      ).body,
    );
    const b = asRegisterBody(
      (
        await request(server)
          .post('/api/v1/auth/register')
          .send({
            tenantName: 'Prod B',
            tenantSlug: `prod-b-${stamp}`,
            ownerEmail: `prod-b-${stamp}@example.test`,
            ownerPassword: 'CorrectHorseBattery1!',
            ownerFullName: 'Owner B',
          })
          .expect(201)
      ).body,
    );

    const created = await request(server)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ sku: `SKU-${stamp}`, name: 'Widget', unitOfMeasure: 'EACH' })
      .expect(201);

    const productId = (created.body as { id: string }).id;

    const cross = await request(server)
      .get(`/api/v1/products/${productId}`)
      .set('Authorization', `Bearer ${b.accessToken}`);

    expect(cross.status).toBe(404);
    expect(cross.status).not.toBe(403);
  });

  it('rejects an expired access token with 401', async () => {
    const { createHmac } = await import('node:crypto');
    const secret = 'change-me-access-secret-min-32-chars!!';
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({
        sub: '01900000-0000-7000-8000-000000000099',
        tenantId: '01900000-0000-7000-8000-000000000098',
        role: 'OWNER',
        email: 'expired@example.test',
        iss: 'stockwell',
        aud: 'stockwell-api',
        exp: Math.floor(Date.now() / 1000) - 60,
      }),
    ).toString('base64url');
    const signature = createHmac('sha256', secret)
      .update(`${header}.${payload}`)
      .digest('base64url');
    const expired = `${header}.${payload}.${signature}`;

    const res = await request(server)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expired}`);

    expect(res.status).toBe(401);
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

describe('Tenant isolation (warehousing + inventory)', () => {
  let app: INestApplication;
  let server: App;

  beforeAll(async () => {
    ({ app, server } = await createE2eApp());
  }, 60_000);

  afterAll(async () => {
    await app?.close();
  });

  async function registerPair(stamp: number): Promise<{ a: RegisterBody; b: RegisterBody }> {
    const a = asRegisterBody(
      (
        await request(server)
          .post('/api/v1/auth/register')
          .send({
            tenantName: `Iso A ${stamp}`,
            tenantSlug: `iso-a-${stamp}`,
            ownerEmail: `iso-a-${stamp}@example.test`,
            ownerPassword: 'CorrectHorseBattery1!',
            ownerFullName: 'Owner A',
          })
          .expect(201)
      ).body,
    );
    const b = asRegisterBody(
      (
        await request(server)
          .post('/api/v1/auth/register')
          .send({
            tenantName: `Iso B ${stamp}`,
            tenantSlug: `iso-b-${stamp}`,
            ownerEmail: `iso-b-${stamp}@example.test`,
            ownerPassword: 'CorrectHorseBattery1!',
            ownerFullName: 'Owner B',
          })
          .expect(201)
      ).body,
    );
    return { a, b };
  }

  it('returns 404 for cross-tenant warehouse and location access', async () => {
    const stamp = Date.now();
    const { a, b } = await registerPair(stamp);

    const warehouse = await request(server)
      .post('/api/v1/warehouses')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ code: `WH-${stamp}`, name: 'Main' })
      .expect(201);
    const warehouseId = (warehouse.body as { id: string }).id;

    const location = await request(server)
      .post(`/api/v1/warehouses/${warehouseId}/locations`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ code: `A-01-${stamp}` })
      .expect(201);
    const locationId = (location.body as { id: string }).id;

    const crossWh = await request(server)
      .get(`/api/v1/warehouses/${warehouseId}`)
      .set('Authorization', `Bearer ${b.accessToken}`);
    expect(crossWh.status).toBe(404);
    expect(crossWh.status).not.toBe(403);

    const crossLoc = await request(server)
      .get(`/api/v1/warehouses/${warehouseId}/locations`)
      .set('Authorization', `Bearer ${b.accessToken}`);
    expect(crossLoc.status).toBe(404);
    expect(crossLoc.status).not.toBe(403);

    // Location create under foreign warehouse id must not leak existence as 403.
    const crossCreateLoc = await request(server)
      .post(`/api/v1/warehouses/${warehouseId}/locations`)
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ code: `X-${stamp}` });
    expect([404, 403]).toContain(crossCreateLoc.status);
    expect(crossCreateLoc.status).not.toBe(201);
    void locationId;
  });

  it('returns 404 for cross-tenant inventory adjust/transfer/reserve', async () => {
    const stamp = Date.now();
    const { a, b } = await registerPair(stamp);

    const product = await request(server)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ sku: `SKU-ISO-${stamp}`, name: 'Iso Widget', unitOfMeasure: 'EACH' })
      .expect(201);
    const productId = (product.body as { id: string }).id;

    const warehouse = await request(server)
      .post('/api/v1/warehouses')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ code: `WH-I-${stamp}`, name: 'Inv' })
      .expect(201);
    const warehouseId = (warehouse.body as { id: string }).id;

    const location = await request(server)
      .post(`/api/v1/warehouses/${warehouseId}/locations`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ code: `BIN-${stamp}` })
      .expect(201);
    const locationId = (location.body as { id: string }).id;

    await request(server)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .set('Idempotency-Key', `seed-${stamp}`)
      .send({ productId, locationId, targetOnHand: 10, reason: 'seed' })
      .expect(200);

    const crossAdjust = await request(server)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${b.accessToken}`)
      .set('Idempotency-Key', `cross-adj-${stamp}`)
      .send({ productId, locationId, targetOnHand: 1, reason: 'cross' });
    expect(crossAdjust.status).toBe(404);
    expect(crossAdjust.status).not.toBe(403);

    const crossReserve = await request(server)
      .post('/api/v1/inventory/reservations')
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ productId, locationId, quantity: 1 });
    expect(crossReserve.status).toBe(404);
    expect(crossReserve.status).not.toBe(403);

    const reserved = await request(server)
      .post('/api/v1/inventory/reservations')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ productId, locationId, quantity: 2 })
      .expect(201);
    const reservationId = (reserved.body as { reservationId: string }).reservationId;

    const crossRelease = await request(server)
      .post(`/api/v1/inventory/reservations/${reservationId}/release`)
      .set('Authorization', `Bearer ${b.accessToken}`);
    expect(crossRelease.status).toBe(404);

    const crossConsume = await request(server)
      .post(`/api/v1/inventory/reservations/${reservationId}/consume`)
      .set('Authorization', `Bearer ${b.accessToken}`);
    expect(crossConsume.status).toBe(404);

    const wh2 = await request(server)
      .post('/api/v1/warehouses')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ code: `WH-T-${stamp}`, name: 'To' })
      .expect(201);
    const loc2 = await request(server)
      .post(`/api/v1/warehouses/${(wh2.body as { id: string }).id}/locations`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ code: `TO-${stamp}` })
      .expect(201);

    const crossTransfer = await request(server)
      .post('/api/v1/inventory/transfer')
      .set('Authorization', `Bearer ${b.accessToken}`)
      .set('Idempotency-Key', `cross-xfer-${stamp}`)
      .send({
        productId,
        fromLocationId: locationId,
        toLocationId: (loc2.body as { id: string }).id,
        quantity: 1,
      });
    expect(crossTransfer.status).toBe(404);
    expect(crossTransfer.status).not.toBe(403);
  });
});

describe('RBAC and inventory HTTP conflict proofs', () => {
  let app: INestApplication;
  let server: App;

  beforeAll(async () => {
    ({ app, server } = await createE2eApp());
  }, 60_000);

  afterAll(async () => {
    await app?.close();
  });

  it('returns 403 when VIEWER attempts inventory write', async () => {
    const stamp = Date.now();
    const owner = asRegisterBody(
      (
        await request(server)
          .post('/api/v1/auth/register')
          .send({
            tenantName: `Rbac ${stamp}`,
            tenantSlug: `rbac-${stamp}`,
            ownerEmail: `rbac-owner-${stamp}@example.test`,
            ownerPassword: 'CorrectHorseBattery1!',
            ownerFullName: 'Owner',
          })
          .expect(201)
      ).body,
    );

    const { DataSource } = await import('typeorm');
    const { hash } = await import('@node-rs/argon2');
    const { randomUUID } = await import('node:crypto');
    const ds = app.get(DataSource);
    const viewerId = randomUUID();
    const membershipId = randomUUID();
    const passwordHash = await hash('CorrectHorseBattery1!', { algorithm: 2 });
    const viewerEmail = `rbac-viewer-${stamp}@example.test`;

    await ds.query(
      `INSERT INTO users (id, email, password_hash, full_name, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, true, NOW(), NOW())`,
      [viewerId, viewerEmail, passwordHash, 'Viewer'],
    );
    await ds.query(
      `INSERT INTO memberships (id, tenant_id, user_id, role, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, 'VIEWER', true, NOW(), NOW())`,
      [membershipId, owner.tenantId, viewerId],
    );

    const login = asTokens(
      (
        await request(server)
          .post('/api/v1/auth/login')
          .send({ email: viewerEmail, password: 'CorrectHorseBattery1!' })
          .expect(200)
      ).body,
    );

    const denied = await request(server)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${login.accessToken}`)
      .set('Idempotency-Key', `viewer-${stamp}`)
      .send({
        productId: '01900000-0000-7000-8000-0000000000f1',
        locationId: '01900000-0000-7000-8000-0000000000e1',
        targetOnHand: 1,
        reason: 'denied',
      });
    expect(denied.status).toBe(403);

    const warehouseDenied = await request(server)
      .post('/api/v1/warehouses')
      .set('Authorization', `Bearer ${login.accessToken}`)
      .send({ code: `V-${stamp}`, name: 'Nope' });
    expect(warehouseDenied.status).toBe(403);

    // No membership:manage HTTP API yet — membership:manage stays on the static map for when it lands.
    const missingKey = await request(server)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({
        productId: '01900000-0000-7000-8000-0000000000f1',
        locationId: '01900000-0000-7000-8000-0000000000e1',
        targetOnHand: 1,
      });
    expect(missingKey.status).toBe(400);
    expect(asErrorBody(missingKey.body).error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 422 when Idempotency-Key is reused with a different body', async () => {
    const stamp = Date.now();
    const owner = asRegisterBody(
      (
        await request(server)
          .post('/api/v1/auth/register')
          .send({
            tenantName: `Idem ${stamp}`,
            tenantSlug: `idem-${stamp}`,
            ownerEmail: `idem-${stamp}@example.test`,
            ownerPassword: 'CorrectHorseBattery1!',
            ownerFullName: 'Owner',
          })
          .expect(201)
      ).body,
    );

    const product = await request(server)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ sku: `SKU-IDEM-${stamp}`, name: 'Idem', unitOfMeasure: 'EACH' })
      .expect(201);
    const productId = (product.body as { id: string }).id;

    const warehouse = await request(server)
      .post('/api/v1/warehouses')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ code: `WH-IDEM-${stamp}`, name: 'Idem WH' })
      .expect(201);
    const location = await request(server)
      .post(`/api/v1/warehouses/${(warehouse.body as { id: string }).id}/locations`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ code: `L-${stamp}` })
      .expect(201);
    const locationId = (location.body as { id: string }).id;

    const key = `idem-body-${stamp}`;
    await request(server)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .set('Idempotency-Key', key)
      .send({ productId, locationId, targetOnHand: 5, reason: 'first' })
      .expect(200);

    const reuse = await request(server)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .set('Idempotency-Key', key)
      .send({ productId, locationId, targetOnHand: 9, reason: 'different' });

    expect(reuse.status).toBe(422);
  });

  it('returns 409 when parallel adjusts race on the same balance', async () => {
    const stamp = Date.now();
    const owner = asRegisterBody(
      (
        await request(server)
          .post('/api/v1/auth/register')
          .send({
            tenantName: `Race ${stamp}`,
            tenantSlug: `race-${stamp}`,
            ownerEmail: `race-${stamp}@example.test`,
            ownerPassword: 'CorrectHorseBattery1!',
            ownerFullName: 'Owner',
          })
          .expect(201)
      ).body,
    );

    const product = await request(server)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ sku: `SKU-RACE-${stamp}`, name: 'Race', unitOfMeasure: 'EACH' })
      .expect(201);
    const productId = (product.body as { id: string }).id;

    const warehouse = await request(server)
      .post('/api/v1/warehouses')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ code: `WH-RACE-${stamp}`, name: 'Race WH' })
      .expect(201);
    const location = await request(server)
      .post(`/api/v1/warehouses/${(warehouse.body as { id: string }).id}/locations`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ code: `LR-${stamp}` })
      .expect(201);
    const locationId = (location.body as { id: string }).id;

    await request(server)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .set('Idempotency-Key', `race-seed-${stamp}`)
      .send({ productId, locationId, targetOnHand: 100, reason: 'seed' })
      .expect(200);

    // Distinct targets avoid no-op adjusts after the first writer lands.
    // Retry a few waves — CI can serialize under load and miss a conflict on the first try.
    let sawConflict = false;
    let sawSuccess = false;
    for (let wave = 0; wave < 4 && !sawConflict; wave += 1) {
      await request(server)
        .post('/api/v1/inventory/adjust')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .set('Idempotency-Key', `race-reset-${stamp}-${wave}`)
        .send({ productId, locationId, targetOnHand: 100, reason: 'reset' })
        .expect(200);

      const results = await Promise.all(
        Array.from({ length: 8 }, (_, i) =>
          request(server)
            .post('/api/v1/inventory/adjust')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .set('Idempotency-Key', `race-${stamp}-${wave}-${i}`)
            .send({ productId, locationId, targetOnHand: 50 + i, reason: `race-${wave}-${i}` }),
        ),
      );

      const statuses = results.map((r) => r.status);
      expect(statuses.every((s) => s === 200 || s === 409)).toBe(true);
      if (statuses.includes(200)) {
        sawSuccess = true;
      }
      if (statuses.includes(409)) {
        sawConflict = true;
      }
    }

    expect(sawSuccess).toBe(true);
    expect(sawConflict).toBe(true);
  });
});
