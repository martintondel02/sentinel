import { jest } from '@jest/globals';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { getConfig, saveConfig, getConfigStatus } from '../config.js';
import request from 'supertest';
import { createApp } from '../server.js';

describe('Config module', () => {
  let tempDir;
  let configPath;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'sentinel-test-'));
    configPath = join(tempDir, 'config.json');
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  describe('getConfig', () => {
    it('returns empty object when file does not exist', () => {
      expect(getConfig(configPath)).toEqual({});
    });

    it('reads existing config', () => {
      writeFileSync(configPath, JSON.stringify({ apiKey: 'test123' }));
      expect(getConfig(configPath)).toEqual({ apiKey: 'test123' });
    });

    it('returns empty object on invalid JSON', () => {
      writeFileSync(configPath, 'not json');
      expect(getConfig(configPath)).toEqual({});
    });
  });

  describe('saveConfig', () => {
    it('creates config file with updates', () => {
      saveConfig({ apiKey: 'abc' }, configPath);
      const saved = JSON.parse(readFileSync(configPath, 'utf8'));
      expect(saved).toEqual({ apiKey: 'abc' });
    });

    it('merges with existing config', () => {
      writeFileSync(configPath, JSON.stringify({ existing: 'val' }));
      saveConfig({ newKey: 'newVal' }, configPath);
      const saved = JSON.parse(readFileSync(configPath, 'utf8'));
      expect(saved).toEqual({ existing: 'val', newKey: 'newVal' });
    });
  });

  describe('getConfigStatus', () => {
    it('returns booleans for each key', () => {
      writeFileSync(configPath, JSON.stringify({ key1: 'value', key2: '', key3: 'x' }));
      expect(getConfigStatus(configPath)).toEqual({
        key1: true,
        key2: false,
        key3: true,
      });
    });

    it('returns empty object for missing file', () => {
      expect(getConfigStatus(configPath)).toEqual({});
    });
  });
});

describe('Config API routes', () => {
  let app;

  beforeAll(() => {
    app = createApp();
  });

  describe('GET /api/config/status', () => {
    it('returns config status', async () => {
      const res = await request(app).get('/api/config/status');
      expect(res.status).toBe(200);
      expect(typeof res.body).toBe('object');
    });
  });

  describe('POST /api/config', () => {
    it('rejects request without keys', async () => {
      const res = await request(app).post('/api/config').send({});
      expect(res.status).toBe(400);
    });

    it('saves config keys', async () => {
      const res = await request(app)
        .post('/api/config')
        .send({ keys: { testKey: 'testValue' } });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ saved: true });
    });
  });
});
