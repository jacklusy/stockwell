import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { type NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import compression from 'compression';
import helmet from 'helmet';
import { Logger as PinoLogger } from 'nestjs-pino';

import { AppModule } from './app.module';
import { APP_CONFIG, type AppConfig } from './config/env';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });

  app.useLogger(app.get(PinoLogger));

  const config = app.get<AppConfig>(APP_CONFIG);

  app.use(helmet());
  app.use(compression());
  app.useBodyParser('json', { limit: '100kb' });
  app.useBodyParser('urlencoded', { limit: '100kb', extended: true });

  app.setGlobalPrefix('api/v1');
  app.enableCors({
    origin: [...config.corsOrigins],
    credentials: true,
  });
  app.enableShutdownHooks();

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Stockwell API')
    .setDescription(
      [
        'Multi-tenant inventory and warehouse management API.',
        '',
        '**Auth:** register or login under `auth`, copy `accessToken`, click **Authorize**, enter `Bearer <token>` (or just the token — Swagger prefixes Bearer when configured).',
        '',
        '**Tenant context** is taken from the JWT (`tenantId` / role). Cross-tenant IDs return 404, not 403.',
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
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    },
  });

  const port = config.port;
  await app.listen(port);
  Logger.log(`Listening on port ${port}`, 'Bootstrap');
}

void bootstrap();
