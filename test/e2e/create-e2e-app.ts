import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';

import { GlobalExceptionFilter } from '@/shared/presentation/filters/global-exception.filter';

import { AppModule } from '@/app.module';

import type { App } from 'supertest/types';

/**
 * Boots the full Nest app for HTTP e2e. Replaces APP_GUARD (ThrottlerGuard)
 * so auth endpoints (limit 5/min) do not flake under an expanded suite.
 */
export async function createE2eApp(): Promise<{ app: INestApplication; server: App }> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(APP_GUARD)
    .useValue({ canActivate: () => true })
    .compile();

  const app = moduleRef.createNestApplication();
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
  return { app, server: app.getHttpServer() as App };
}
