import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';

describe('Noujan Tech Core API (e2e - P0 HTTP & DB)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET / returns project greeting with security headers and X-Request-Id', async () => {
    const res = await request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('heloo nozhantec');

    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/i);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('GET /api/v1/health verifies live PostgreSQL connectivity', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(res.body).toEqual(expect.objectContaining({ status: 'ok', database: 'up' }));
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('GET /api/v1/openapi.json serves complete OpenAPI 3.1 contract with path parameters', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/openapi.json')
      .expect(200);

    expect(res.body.openapi).toBe('3.1.0');
    expect(res.body.paths['/health']).toBeDefined();
    expect(res.body.paths['/contracts/{contractId}/sign/challenge']).toBeDefined();

    for (const [pathTemplate, methods] of Object.entries(res.body.paths as Record<string, Record<string, { parameters?: Array<{ name: string; in: string }> }>>)) {
      const pathVars = [...pathTemplate.matchAll(/\{([^}]+)\}/g)].map(match => match[1]);
      for (const operation of Object.values(methods)) {
        const declaredPathParams = (operation.parameters ?? []).filter(p => p.in === 'path').map(p => p.name);
        for (const variable of pathVars) {
          expect(declaredPathParams).toContain(variable);
        }
      }
    }
  });

  it('GET /api/v1/docs serves interactive Swagger UI HTML', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/docs')
      .expect(200);

    expect(res.headers['content-type']).toContain('text/html');
    expect(res.text).toContain('/api/v1/openapi.json');
  });

  it('rejects unauthenticated requests with standardized ErrorEnvelope', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('X-Request-Id', 'e2e_req_12345678')
      .expect(401);

    expect(res.body).toEqual({
      code: 'AUTH_REQUIRED',
      message: 'AUTH_REQUIRED',
      fieldErrors: [],
      requestId: 'e2e_req_12345678',
    });
  });

  it('rejects malformed UUID route params with 400 ErrorEnvelope instead of 500', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/public/services/plans/not-a-valid-uuid/price')
      .expect(400);

    expect(res.body).toEqual(expect.objectContaining({
      code: 'VALIDATION_FAILED',
      fieldErrors: [],
      requestId: expect.any(String),
    }));
  });

  it('rate-limits public quote submissions after burst threshold', async () => {
    for (let i = 0; i < 5; i++) {
      await request(app.getHttpServer())
        .post('/api/v1/public/quotes')
        .send({ name: 'A', phone: 'invalid' })
        .expect(400);
    }

    const limited = await request(app.getHttpServer())
      .post('/api/v1/public/quotes')
      .send({ name: 'A', phone: 'invalid' })
      .expect(429);

    expect(limited.body.code).toBe('RATE_LIMITED');
    expect(limited.headers['retry-after']).toBeDefined();
  });
});
