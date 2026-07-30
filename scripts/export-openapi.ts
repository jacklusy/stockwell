import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';

import { AppModule } from '../src/app.module';

/**
 * Boots the app long enough to emit OpenAPI JSON (P-05).
 * Requires DATABASE_URL + REDIS_URL (docker compose or CI services).
 */
async function exportOpenApi(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  app.setGlobalPrefix('api/v1');
  // BullMQ workers register in onModuleInit — init before reading the module graph.
  await app.init();

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Stockwell API')
    .setDescription(
      [
        'Multi-tenant inventory and warehouse management API.',
        '',
        '**Auth:** register or login under `auth`, copy `accessToken`, click **Authorize**.',
        '',
        '**Tenant context** comes from the JWT. Cross-tenant IDs return 404, not 403.',
        '',
        'Mutating inventory routes require an `Idempotency-Key` header.',
      ].join('\n'),
    )
    .setVersion('0.1.0')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      description: 'Paste the accessToken from /api/v1/auth/login or /api/v1/auth/register',
    })
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  const outPath = join(process.cwd(), 'openapi.json');
  writeFileSync(outPath, `${JSON.stringify(document, null, 2)}\n`);

  await app.close();
  // CLI feedback only
  process.stdout.write(`Wrote ${outPath}\n`);
}

void exportOpenApi().catch((error: unknown) => {
  process.stderr.write(`${String(error)}\n`);
  process.exit(1);
});
