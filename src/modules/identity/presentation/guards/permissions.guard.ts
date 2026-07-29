import { CanActivate, ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { ForbiddenError } from '@/shared/application/errors/application-error';

import {
  roleHasPermission,
  type Permission,
} from '@/modules/identity/application/rbac/permissions';
import { isMembershipRole } from '@/modules/identity/domain/value-objects/membership-role.vo';

import type { Request } from 'express';

export const PERMISSIONS_KEY = 'permissions';
export const RequirePermissions = (...permissions: Permission[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

type AuthedRequest = Request & {
  user?: { role?: string };
};

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Permission[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!required || required.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const role = request.user?.role;

    if (!role || !isMembershipRole(role)) {
      throw new ForbiddenError('Insufficient permissions');
    }

    const allowed = required.every((permission) => roleHasPermission(role, permission));
    if (!allowed) {
      throw new ForbiddenError('Insufficient permissions');
    }

    return true;
  }
}
