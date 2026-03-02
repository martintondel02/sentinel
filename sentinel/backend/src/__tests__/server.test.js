import { jest } from '@jest/globals';
import request from 'supertest';
import { createApp } from '../server.js';

describe('SENTINEL API', () => {
  let app;

  beforeAll(() => {
    app = createApp();
  });

  describe('GET /api/status', () => {
    it('returns ok status with sources object', async () => {
      const res = await request(app).get('/api/status');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'ok', sources: {} });
    });
  });
});
