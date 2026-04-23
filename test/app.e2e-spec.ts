import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { setupSwagger } from './../src/main';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    setupSwagger(app);
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect({ data: 'Hello World!' });
  });

  it('/docs-json (GET) exposes expected OpenAPI contract', async () => {
    const response = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);
    const body = response.body as {
      paths?: Record<string, unknown>;
      tags?: Array<{ name?: string }>;
      components?: {
        schemas?: Record<string, unknown>;
        securitySchemes?: unknown;
      };
    };

    expect(body.paths?.['/']).toBeDefined();
    expect(body.paths?.['/promo-codes']).toBeDefined();
    expect(body.paths?.['/promo-codes/{id}']).toBeDefined();
    expect(body.paths?.['/activations']).toBeDefined();
    const getPromoById = (
      body.paths?.['/promo-codes/{id}'] as
        | { get?: { responses?: Record<string, unknown> } }
        | undefined
    )?.get;
    const postActivation = (
      body.paths?.['/activations'] as
        | { post?: { responses?: Record<string, unknown> } }
        | undefined
    )?.post;
    expect(body.tags?.some((tag) => tag.name === 'promo-codes')).toBe(true);
    expect(body.tags?.some((tag) => tag.name === 'activations')).toBe(true);
    expect(body.components?.schemas?.CreatePromoCodeDto).toBeDefined();
    expect(body.components?.schemas?.CreateActivationDto).toBeDefined();
    expect(getPromoById?.responses?.['400']).toBeDefined();
    expect(getPromoById?.responses?.['404']).toBeDefined();
    expect(postActivation?.responses?.['409']).toBeDefined();
    expect(body.components?.securitySchemes).toBeUndefined();
  });
});
