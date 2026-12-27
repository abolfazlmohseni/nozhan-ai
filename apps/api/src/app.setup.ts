import { RequestMethod, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { ApiExceptionFilter } from './common/http/api-exception.filter.js';
import { requestIdMiddleware } from './common/http/request-id.middleware.js';

export function configureApp(app: INestApplication): void {
  const configService = app.get(ConfigService);
  const corsOrigins = configService.get<string[]>('app.corsOrigins') ?? [];
  const trustProxy = configService.get<boolean | number>('app.trustProxy') ?? false;

  const expressApp = app.getHttpAdapter().getInstance() as Express;
  expressApp.disable('x-powered-by');
  if (trustProxy !== false) {
    expressApp.set('trust proxy', trustProxy);
  }

  // Cap JSON & URL-encoded body size to 1MB to prevent RAM exhaustion from oversized payloads
  expressApp.use(express.json({ limit: '1mb' }));
  expressApp.use(express.urlencoded({ extended: true, limit: '1mb' }));

  app.setGlobalPrefix('api/v1', {
    exclude: [{ path: '', method: RequestMethod.GET }],
  });

  app.use(requestIdMiddleware);

  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (process.env.NODE_ENV === 'production') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    if (!req.path.startsWith('/api/v1/public/') && req.path !== '/api/v1/openapi.json') {
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  });

  app.useGlobalFilters(new ApiExceptionFilter());

  if (corsOrigins.length > 0) {
    app.enableCors({
      origin: corsOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'If-Match', 'X-Request-Id'],
    });
  }

  app.enableShutdownHooks();
}
