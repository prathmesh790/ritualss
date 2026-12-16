import '../fixtures/setupEnv.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { createApp } from '../../src/app.js';

const app = createApp();

test('GET /api/health returns structured degraded response when DB is disconnected', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 503);
  assert.equal(res.body.success, false);
  assert.equal(res.body.data.db, 'disconnected');
});

test('Unknown route returns standardized 404 error envelope', async () => {
  const res = await request(app).get('/api/does-not-exist');
  assert.equal(res.status, 404);
  assert.equal(res.body.success, false);
  assert.equal(res.body.code, 'ROUTE_NOT_FOUND');
  assert.ok(Array.isArray(res.body.errors));
});

test('Protected routes reject missing JWT with 401 UNAUTHORIZED', async () => {
  const res = await request(app).get('/api/users/me');
  assert.equal(res.status, 401);
  assert.equal(res.body.success, false);
  assert.equal(res.body.code, 'UNAUTHORIZED');
});

test('Zod validation returns 400 VALIDATION_ERROR with field errors', async () => {
  const res = await request(app).post('/api/auth/register').send({
    name: 'A',
    handle: 'bad handle!',
    email: 'not-an-email',
    password: '123',
  });
  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.equal(res.body.code, 'VALIDATION_ERROR');
  assert.ok(res.body.errors.length >= 3);
});

test('CORS allows https://ritualss.vercel.app origin on preflight and requests', async () => {
  const res = await request(app)
    .options('/api/auth/login')
    .set('Origin', 'https://ritualss.vercel.app')
    .set('Access-Control-Request-Method', 'POST');
  assert.equal(res.status, 204);
  assert.equal(res.headers['access-control-allow-origin'], 'https://ritualss.vercel.app');
  assert.equal(res.headers['access-control-allow-credentials'], 'true');
});

test('CORS rejects disallowed origin with 403 CORS_NOT_ALLOWED', async () => {
  const res = await request(app)
    .get('/api/restaurants')
    .set('Origin', 'https://evil.example.com');
  assert.equal(res.status, 403);
  assert.equal(res.body.success, false);
  assert.equal(res.body.code, 'CORS_NOT_ALLOWED');
});

test('Malformed JSON request body returns 400 INVALID_JSON', async () => {
  const res = await request(app)
    .post('/api/auth/login')
    .set('Content-Type', 'application/json')
    .send('{"email":');
  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.equal(res.body.code, 'INVALID_JSON');
});
