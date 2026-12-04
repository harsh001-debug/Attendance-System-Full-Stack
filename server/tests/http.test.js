import request from 'supertest';
import { describe, it } from 'vitest';
import { createApp } from '../app.js';

const origin = 'http://localhost:5173';
const api = request(createApp({ origin, jwtSecret: 'test-secret-for-http-boundaries-only', production: false }));

describe('HTTP boundaries', () => {
  it('rejects missing and foreign origins on state-changing requests', async () => {
    await api.post('/api/auth/login').expect(403);
    await api.post('/api/auth/login').set('Origin', 'https://example.invalid').expect(403);
    await api.post('/api/auth/logout').set('Origin', origin).expect(204);
  });

  it('rejects malformed requests and unauthenticated HR requests', async () => {
    await api.post('/api/auth/register').set('Origin', origin).send({ email: 'invalid' }).expect(400);
    await api.get('/api/hr/dashboard').expect(401);
    await api.get('/api/unknown').expect(404);
  });
});
