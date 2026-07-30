import { AsyncLocalStorage } from 'node:async_hooks';

import type { TenantId, UserId } from '@/shared/domain/branded-ids';

export type RequestContext = {
  correlationId: string;
  tenantId?: TenantId;
  userId?: UserId;
  role?: string;
};

const store = new AsyncLocalStorage<RequestContext>();

export function runWithContext<T>(context: RequestContext, fn: () => T): T {
  return store.run(context, fn);
}

export function getRequestContext(): RequestContext | undefined {
  return store.getStore();
}

export function bindAuthToContext(params: {
  tenantId: TenantId;
  userId: UserId;
  role: string;
}): void {
  const ctx = store.getStore();
  if (!ctx) {
    return;
  }
  ctx.tenantId = params.tenantId;
  ctx.userId = params.userId;
  ctx.role = params.role;
}

export function requireTenantId(): TenantId {
  const tenantId = store.getStore()?.tenantId;
  if (!tenantId) {
    throw new Error('Tenant context is not available. Ensure JWT auth ran first.');
  }
  return tenantId;
}

export function requireUserId(): UserId {
  const userId = store.getStore()?.userId;
  if (!userId) {
    throw new Error('User context is not available. Ensure JWT auth ran first.');
  }
  return userId;
}
