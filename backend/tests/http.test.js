import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { loadConfig } from '../config/env.js';

const origin = 'http://localhost:5173';
const config = { origin, jwtSecret: 'test-secret-for-http-boundaries-only', production: false };
const api = request(createApp(config));

describe('HTTP boundaries', () => {
  it('rejects missing and foreign origins on state-changing requests', async () => {
    await api.post('/api/auth/login').expect(403);
    await api.post('/api/auth/login').set('Origin', 'https://example.invalid').expect(403);
    await api.put('/api/notifications/read').set('Origin', 'https://example.invalid').expect(403);
    await api.delete('/api/hr/work-calendar/2090-12-09').expect(403);
    await api.post('/api/auth/logout').set('Origin', origin).expect(204);
  });

  it('returns sanitized errors for malformed and oversized request bodies', async () => {
    const login = () => api.post('/api/auth/login').set('Origin', origin).type('json');
    await login().send('{"identifier":').expect(400, { message: 'Request body must be valid JSON.' });
    await login().send({ password: 'a'.repeat(17_000) }).expect(413, { message: 'Request body is too large.' });
    await api.get('/api/unknown').expect(404, { message: 'API endpoint not found.' });
  });

  it.each([
    ['get', '/api/auth/me'],
    ['get', '/api/work-calendar'],
    ['get', '/api/notifications'],
    ['put', '/api/notifications/read'],
    ['get', '/api/attendance/today'],
    ['get', '/api/attendance/history'],
    ['get', '/api/attendance/summary'],
    ['post', '/api/attendance/check-in'],
    ['post', '/api/attendance/check-out'],
    ['get', '/api/hr/dashboard'],
    ['get', '/api/hr/employees'],
    ['get', '/api/hr/attendance'],
    ['get', '/api/hr/reports'],
    ['put', '/api/hr/work-calendar/2090-12-09'],
    ['delete', '/api/hr/work-calendar/2090-12-09'],
    ['put', '/api/hr/leave-deductions/bulk'],
    ['put', '/api/hr/leave-deductions/000000000000000000000000/2090-12-09'],
    ['delete', '/api/hr/leave-deductions/000000000000000000000000/2090-12-09'],
  ])('requires authentication for %s %s', async (method, path) => {
    const response = await api[method](path).set('Origin', origin).expect(401);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body).toEqual({ message: 'Sign in to continue.' });
  });

  it('reports missing mail configuration independently of the signup role', async () => {
    const code = () => api.post('/api/auth/register/code').set('Origin', origin);
    await code().send({ email: 'hr@example.org', role: 'HR' }).expect(503);
    await code().send({ email: 'employee@example.org', role: 'EMPLOYEE' }).expect(503);
    await code().send({ email: 'invalid' }).expect(400);
    await code().send({ email: 'valid@example.org', role: 'UNKNOWN' }).expect(400);
  });

  it('prefers Resend when configured and keeps SMTP available', () => {
    const env = { MONGODB_URI: 'mongodb://127.0.0.1/attendflow', JWT_SECRET: config.jwtSecret, APP_ORIGIN: origin };
    const smtp = { SMTP_HOST: 'smtp.example.org', SMTP_USER: 'mail@example.org', SMTP_PASSWORD: 'test-password' };
    expect(loadConfig({ ...env, ...smtp })).toMatchObject({ resend: null, smtp: { host: 'smtp.example.org' } });
    expect(loadConfig({ ...env, ...smtp, RESEND_API_KEY: 'test-key', RESEND_FROM: 'signup@example.org' }))
      .toMatchObject({ resend: { apiKey: 'test-key', from: 'signup@example.org' }, smtp: null });
  });

  it('prefers EmailJS when configured and requires a server key', () => {
    const env = {
      MONGODB_URI: 'mongodb://127.0.0.1/attendflow', JWT_SECRET: config.jwtSecret, APP_ORIGIN: origin,
      EMAILJS_SERVICE_ID: 'service_test', EMAILJS_TEMPLATE_ID: 'template_test', EMAILJS_PUBLIC_KEY: 'test-public',
      RESEND_API_KEY: 'test-resend-key', RESEND_FROM: 'signup@example.org', SMTP_HOST: 'smtp.example.org',
    };
    expect(() => loadConfig(env)).toThrow('EMAILJS_PRIVATE_KEY');
    expect(loadConfig({ ...env, EMAILJS_PRIVATE_KEY: 'test-private' })).toMatchObject({
      emailjs: { serviceId: 'service_test', templateId: 'template_test', publicKey: 'test-public', privateKey: 'test-private' },
      resend: null, smtp: null,
    });
  });

  it.each([
    { RESEND_API_KEY: 'test-key' },
    { RESEND_FROM: 'signup@example.org' },
    { RESEND_API_KEY: 'test-key', RESEND_FROM: 'invalid-address' },
  ])('rejects incomplete or invalid Resend configuration', (resendEnv) => {
    expect(() => loadConfig({
      MONGODB_URI: 'mongodb://127.0.0.1/attendflow', JWT_SECRET: config.jwtSecret, APP_ORIGIN: origin, ...resendEnv,
    })).toThrow('Set RESEND_API_KEY and a valid RESEND_FROM email address.');
  });

  it('limits repeated invalid sign-in attempts', async () => {
    const throttled = request(createApp(config));
    for (let attempt = 0; attempt < 15; attempt++) {
      await throttled.post('/api/auth/login').set('Origin', origin).send({ identifier: 42 }).expect(400);
    }
    await throttled.post('/api/auth/login').set('Origin', origin).send({ identifier: 42 }).expect(429);
  });

  it('uses the Render origin and isolates sign-in limits by forwarded client IP', async () => {
    const renderOrigin = 'https://attendflow.onrender.com';
    const env = {
      NODE_ENV: 'production', RENDER: 'true', RENDER_EXTERNAL_URL: renderOrigin, PORT: '10000',
      MONGODB_URI: 'mongodb://127.0.0.1/attendflow', JWT_SECRET: config.jwtSecret,
    };
    const renderConfig = loadConfig(env);
    expect(renderConfig).toMatchObject({ origin: renderOrigin, port: 10000 });
    expect(loadConfig({ ...env, APP_ORIGIN: 'https://attendance.example.org' }).origin)
      .toBe('https://attendance.example.org');
    const renderApp = request(createApp(renderConfig));
    const login = (ip) => renderApp.post('/api/auth/login')
      .set('Origin', renderOrigin).set('X-Forwarded-For', ip).send({ identifier: 42 });

    for (let attempt = 0; attempt < 15; attempt++) await login('192.0.2.1').expect(400);
    await login('192.0.2.1').expect(429);
    await login('192.0.2.2').expect(400);
  });

  it('serves security headers and excludes server configuration from the website', async () => {
    const production = request(createApp({ ...config, production: true }, { serveClient: true }));
    const response = await production.get('/api/auth/me').expect(401);
    expect(response.headers['content-security-policy']).toContain("frame-ancestors 'self'");
    expect(response.headers['strict-transport-security']).toContain('max-age=');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
    await production.get('/backend/.env').expect(404);
    await production.get('/backend/package.json').expect(404);
  });
});
