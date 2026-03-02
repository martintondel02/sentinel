# SENTINEL Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a real-time global military awareness dashboard with tactical ops center UI, 34 free data sources, and Docker deployment.

**Architecture:** React 19 + Vite frontend served by nginx, Node.js/Express backend with WebSocket, both in Docker via docker-compose. nginx reverse proxies `/api/*` and `/ws` to the backend; everything else serves the React SPA.

**Tech Stack:** React 19, Vite, globe.gl, CSS Modules, Node.js, Express, ws, node-cache, nginx, Docker, docker-compose

---

## Phase 1 — Project Scaffold

### Task 1: Create directory structure

**Files:**
- Create: `sentinel/docker-compose.yml`
- Create: `sentinel/.gitignore`
- Create: `sentinel/frontend/package.json`
- Create: `sentinel/backend/package.json`

**Step 1: Create all directories**

```bash
mkdir -p sentinel/frontend/src/components sentinel/frontend/src/hooks \
         sentinel/frontend/src/services sentinel/frontend/src/styles \
         sentinel/frontend/public \
         sentinel/backend/src/services sentinel/backend/src/routes \
         sentinel/backend/data
```

**Step 2: Create `sentinel/.gitignore`**

```
node_modules/
dist/
backend/config.json
.env
*.local
```

**Step 3: Create `sentinel/docker-compose.yml`**

```yaml
services:
  frontend:
    build: ./frontend
    ports:
      - "8080:80"
    depends_on:
      - backend
    restart: unless-stopped

  backend:
    build: ./backend
    ports:
      - "3001:3001"
    volumes:
      - ./backend/config.json:/app/config.json
    restart: unless-stopped
```

**Step 4: Create `sentinel/backend/package.json`**

```json
{
  "name": "sentinel-backend",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "node --watch src/server.js",
    "start": "node src/server.js",
    "test": "node --experimental-vm-modules node_modules/.bin/jest --runInBand"
  },
  "dependencies": {
    "express": "^4.19.2",
    "ws": "^8.18.0",
    "node-cache": "^5.1.2",
    "node-fetch": "^3.3.2",
    "rss-parser": "^3.13.0",
    "cors": "^2.8.5"
  },
  "devDependencies": {
    "jest": "^29.7.0",
    "jest-environment-node": "^29.7.0"
  }
}
```

**Step 5: Create `sentinel/frontend/package.json`**

```json
{
  "name": "sentinel-frontend",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "test": "vitest run"
  },
  "dependencies": {
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "globe.gl": "^2.31.0"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.4",
    "vite": "^6.0.0",
    "vitest": "^2.1.0",
    "@testing-library/react": "^16.0.0",
    "@testing-library/jest-dom": "^6.6.0",
    "jsdom": "^25.0.0"
  }
}
```

**Step 6: Commit**

```bash
git add sentinel/
git commit -m "feat: scaffold sentinel project structure"
```

---

### Task 2: Backend Express server + health check

**Files:**
- Create: `sentinel/backend/src/server.js`
- Create: `sentinel/backend/src/routes/api.js`
- Test: `sentinel/backend/src/__tests__/server.test.js`

**Step 1: Write the failing test**

Create `sentinel/backend/src/__tests__/server.test.js`:

```js
import { createApp } from '../server.js';

describe('GET /api/status', () => {
  let app;
  beforeEach(() => { app = createApp(); });

  test('returns 200 with sources object', async () => {
    const { default: request } = await import('supertest');
    const res = await request(app).get('/api/status');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status', 'ok');
    expect(res.body).toHaveProperty('sources');
  });
});
```

Add `supertest` to devDependencies and run:

```bash
cd sentinel/backend && npm install supertest --save-dev
npm test
```
Expected: FAIL — `createApp` not defined.

**Step 2: Create `sentinel/backend/src/server.js`**

```js
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { apiRouter } from './routes/api.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/api', apiRouter);
  return app;
}

if (process.env.NODE_ENV !== 'test') {
  const app = createApp();
  const server = createServer(app);
  const PORT = process.env.PORT || 3001;
  server.listen(PORT, () => console.log(`SENTINEL backend running on :${PORT}`));
}
```

**Step 3: Create `sentinel/backend/src/routes/api.js`**

```js
import { Router } from 'express';

export const apiRouter = Router();

// Source status registry — services register themselves here
export const sourceStatus = {};

apiRouter.get('/status', (req, res) => {
  res.json({ status: 'ok', sources: sourceStatus });
});
```

**Step 4: Run test — expect PASS**

```bash
cd sentinel/backend && npm test
```

**Step 5: Commit**

```bash
git add sentinel/backend/src/
git commit -m "feat: sentinel backend express server with /api/status"
```

---

### Task 3: Config management (API key storage)

**Files:**
- Create: `sentinel/backend/src/config.js`
- Create: `sentinel/backend/config.json` (empty default)
- Modify: `sentinel/backend/src/routes/api.js`
- Test: `sentinel/backend/src/__tests__/config.test.js`

**Step 1: Write the failing test**

Create `sentinel/backend/src/__tests__/config.test.js`:

```js
import { getConfig, saveConfig, getConfigStatus } from '../config.js';
import { writeFileSync, unlinkSync } from 'fs';

const TEST_CONFIG_PATH = '/tmp/sentinel-test-config.json';

beforeEach(() => writeFileSync(TEST_CONFIG_PATH, '{}'));
afterEach(() => { try { unlinkSync(TEST_CONFIG_PATH); } catch {} });

test('getConfig returns empty object when file is empty', () => {
  const cfg = getConfig(TEST_CONFIG_PATH);
  expect(cfg).toEqual({});
});

test('saveConfig writes keys to file', () => {
  saveConfig({ acled: 'testkey123' }, TEST_CONFIG_PATH);
  const cfg = getConfig(TEST_CONFIG_PATH);
  expect(cfg.acled).toBe('testkey123');
});

test('getConfigStatus returns booleans, never key values', () => {
  saveConfig({ acled: 'testkey123', aisstream: '' }, TEST_CONFIG_PATH);
  const status = getConfigStatus(TEST_CONFIG_PATH);
  expect(status).toEqual({ acled: true, aisstream: false });
});
```

Run: `cd sentinel/backend && npm test`
Expected: FAIL

**Step 2: Create `sentinel/backend/src/config.js`**

```js
import { readFileSync, writeFileSync, existsSync } from 'fs';

const DEFAULT_PATH = new URL('../../config.json', import.meta.url).pathname;

export function getConfig(path = DEFAULT_PATH) {
  if (!existsSync(path)) return {};
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return {};
  }
}

export function saveConfig(updates, path = DEFAULT_PATH) {
  const current = getConfig(path);
  const merged = { ...current, ...updates };
  writeFileSync(path, JSON.stringify(merged, null, 2));
}

export function getConfigStatus(path = DEFAULT_PATH) {
  const cfg = getConfig(path);
  return Object.fromEntries(
    Object.entries(cfg).map(([k, v]) => [k, Boolean(v)])
  );
}
```

**Step 3: Create default `sentinel/backend/config.json`**

```json
{}
```

**Step 4: Add config routes to `sentinel/backend/src/routes/api.js`**

```js
import { Router } from 'express';
import { getConfigStatus, saveConfig } from '../config.js';

export const apiRouter = Router();
export const sourceStatus = {};

apiRouter.get('/status', (req, res) => {
  res.json({ status: 'ok', sources: sourceStatus });
});

apiRouter.get('/config/status', (req, res) => {
  res.json(getConfigStatus());
});

apiRouter.post('/config', (req, res) => {
  const { keys } = req.body;
  if (!keys || typeof keys !== 'object') {
    return res.status(400).json({ error: 'keys object required' });
  }
  saveConfig(keys);
  res.json({ ok: true, status: getConfigStatus() });
});
```

**Step 5: Run tests — expect PASS**

```bash
cd sentinel/backend && npm test
```

**Step 6: Commit**

```bash
git add sentinel/backend/src/config.js sentinel/backend/src/routes/api.js sentinel/backend/config.json
git commit -m "feat: sentinel config management with API key storage"
```

---

### Task 4: Frontend Vite + tactical theme

**Files:**
- Create: `sentinel/frontend/index.html`
- Create: `sentinel/frontend/vite.config.js`
- Create: `sentinel/frontend/src/main.jsx`
- Create: `sentinel/frontend/src/App.jsx`
- Create: `sentinel/frontend/src/styles/theme.css`
- Create: `sentinel/frontend/src/styles/App.module.css`

**Step 1: Create `sentinel/frontend/index.html`**

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>SENTINEL — Global Awareness System</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
```

**Step 2: Create `sentinel/frontend/vite.config.js`**

```js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:3001',
      '/ws': { target: 'ws://localhost:3001', ws: true }
    }
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.js']
  }
});
```

**Step 3: Create `sentinel/frontend/src/test-setup.js`**

```js
import '@testing-library/jest-dom';
```

**Step 4: Create `sentinel/frontend/src/styles/theme.css`**

```css
:root {
  --bg-primary: #13151a;
  --bg-panel: #1e2028;
  --bg-panel-hover: #252830;
  --border-cyan: #00d4ff22;
  --border-cyan-bright: #00d4ff66;
  --accent-cyan: #00d4ff;
  --accent-naval: #00ff88;
  --accent-aircraft: #ffd700;
  --accent-conflict: #ff4444;
  --accent-satellite: #a855f7;
  --accent-firms: #ff6b35;
  --text-primary: #e0e8f0;
  --text-secondary: #7a8a9a;
  --text-dim: #3a4a5a;
  --font-header: 'Orbitron', monospace;
  --font-data: 'Space Mono', monospace;
  --glow-cyan: 0 0 8px #00d4ff44, 0 0 16px #00d4ff22;
  --glow-naval: 0 0 8px #00ff8844;
  --glow-conflict: 0 0 8px #ff444444;
}

*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

html, body, #root {
  width: 100%; height: 100%; overflow: hidden;
  background: var(--bg-primary);
  color: var(--text-primary);
  font-family: var(--font-data);
}

/* Scanline overlay for CRT feel */
body::after {
  content: '';
  position: fixed;
  inset: 0;
  background: repeating-linear-gradient(
    0deg,
    transparent,
    transparent 2px,
    rgba(0,0,0,0.03) 2px,
    rgba(0,0,0,0.03) 4px
  );
  pointer-events: none;
  z-index: 9999;
}

::-webkit-scrollbar { width: 4px; }
::-webkit-scrollbar-track { background: var(--bg-primary); }
::-webkit-scrollbar-thumb { background: var(--border-cyan-bright); border-radius: 2px; }
```

**Step 5: Create `sentinel/frontend/src/App.jsx`**

```jsx
import './styles/theme.css';
import styles from './styles/App.module.css';

export default function App() {
  return (
    <div className={styles.app}>
      <div className={styles.topbar}>
        <span className={styles.logo}>◈ SENTINEL</span>
        <span className={styles.title}>GLOBAL AWARENESS SYSTEM</span>
        <span className={styles.clock} id="utc-clock">UTC --:--:-- Z</span>
      </div>
      <div className={styles.body}>
        <aside className={styles.leftPanel}>ASSETS</aside>
        <main className={styles.globe}>GLOBE</main>
        <aside className={styles.rightPanel}>CONFLICT FEED</aside>
      </div>
    </div>
  );
}
```

**Step 6: Create `sentinel/frontend/src/styles/App.module.css`**

```css
.app { display: flex; flex-direction: column; width: 100%; height: 100%; }

.topbar {
  display: flex; align-items: center; gap: 16px;
  padding: 0 20px; height: 48px;
  background: var(--bg-panel);
  border-bottom: 1px solid var(--border-cyan-bright);
  flex-shrink: 0;
}

.logo {
  font-family: var(--font-header);
  font-size: 18px; font-weight: 900;
  color: var(--accent-cyan);
  text-shadow: var(--glow-cyan);
  letter-spacing: 4px;
}

.title {
  font-family: var(--font-header);
  font-size: 11px; font-weight: 400;
  color: var(--text-secondary);
  letter-spacing: 3px;
  flex: 1; text-align: center;
}

.clock {
  font-family: var(--font-data);
  font-size: 13px;
  color: var(--accent-cyan);
  letter-spacing: 2px;
}

.body { display: flex; flex: 1; overflow: hidden; }

.leftPanel {
  width: 260px; flex-shrink: 0;
  background: var(--bg-panel);
  border-right: 1px solid var(--border-cyan);
  padding: 12px;
  overflow-y: auto;
}

.globe { flex: 1; position: relative; }

.rightPanel {
  width: 300px; flex-shrink: 0;
  background: var(--bg-panel);
  border-left: 1px solid var(--border-cyan);
  padding: 12px;
  overflow-y: auto;
}
```

**Step 7: Create `sentinel/frontend/src/main.jsx`**

```jsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode><App /></StrictMode>
);
```

**Step 8: Install frontend deps and verify dev server starts**

```bash
cd sentinel/frontend && npm install
npm run dev
```
Expected: Vite dev server starts, browser shows dark layout with SENTINEL topbar, three panels.

**Step 9: Commit**

```bash
git add sentinel/frontend/
git commit -m "feat: sentinel frontend scaffold with tactical theme"
```

---

## Phase 2 — Backend Data Services

### Task 5: Aircraft service (adsb.fi + OpenSky fallback)

**Files:**
- Create: `sentinel/backend/src/services/aircraft.js`
- Test: `sentinel/backend/src/__tests__/aircraft.test.js`

**Step 1: Write the failing test**

```js
// sentinel/backend/src/__tests__/aircraft.test.js
import { normalizeAdsbFi, filterMilitary } from '../services/aircraft.js';

test('normalizeAdsbFi maps raw adsb.fi ac array to standard format', () => {
  const raw = [{
    hex: 'ae1234', flight: 'RCH123', lat: 40.1, lon: -75.2,
    alt_baro: 35000, gs: 480, track: 270, t: 'B744', r: 'N12345'
  }];
  const result = normalizeAdsbFi(raw);
  expect(result[0]).toMatchObject({
    id: 'ae1234', callsign: 'RCH123',
    lat: 40.1, lon: -75.2, alt: 35000,
    speed: 480, heading: 270,
    type: 'aircraft', source: 'adsb.fi'
  });
});

test('filterMilitary returns only aircraft with military indicators', () => {
  const assets = [
    { id: 'ae1234', callsign: 'RCH123', country: 'US' },  // RCH = USAF
    { id: 'ab9999', callsign: 'UAL123', country: 'US' },  // United Airlines
    { id: 'ae5678', callsign: 'LAGR01', country: 'US' },  // military
  ];
  const result = filterMilitary(assets);
  expect(result.map(a => a.callsign)).toContain('RCH123');
  expect(result.map(a => a.callsign)).toContain('LAGR01');
  expect(result.map(a => a.callsign)).not.toContain('UAL123');
});
```

Run: `cd sentinel/backend && npm test`
Expected: FAIL

**Step 2: Create `sentinel/backend/src/services/aircraft.js`**

```js
import fetch from 'node-fetch';
import NodeCache from 'node-cache';

const cache = new NodeCache({ stdTTL: 30 });

// Military callsign prefixes (USAF/USN/NATO common prefixes)
const MIL_PREFIXES = [
  'RCH','LAGR','JAKE','SPAR','SAM','AIR','EXEC','VENUS','IRON',
  'CHAOS','COWBOY','VIPER','REACH','DUKE','HAWK','EAGLE','GHOST',
  'NATO','NAVO','BRIT','ASCOT','FRANK','STING','ATLAS','COMET'
];

// Military ICAO hex ranges (US military: ae0000-afffff)
const MIL_HEX_RANGES = [
  { min: 0xae0000, max: 0xafffff }, // US Military
  { min: 0x43c000, max: 0x43cfff }, // UK Military
  { min: 0x3c0000, max: 0x3c7fff }, // Germany (some mil)
];

function isMilHex(hex) {
  const n = parseInt(hex, 16);
  return MIL_HEX_RANGES.some(r => n >= r.min && n <= r.max);
}

function isMilCallsign(callsign) {
  if (!callsign) return false;
  return MIL_PREFIXES.some(p => callsign.toUpperCase().startsWith(p));
}

export function filterMilitary(assets) {
  return assets.filter(a => isMilCallsign(a.callsign) || isMilHex(a.id));
}

export function normalizeAdsbFi(acArray) {
  return acArray
    .filter(ac => ac.lat && ac.lon)
    .map(ac => ({
      id: ac.hex,
      callsign: (ac.flight || '').trim(),
      lat: ac.lat,
      lon: ac.lon,
      alt: ac.alt_baro || ac.alt_geom || 0,
      speed: ac.gs || 0,
      heading: ac.track || 0,
      aircraftType: ac.t || 'UNKN',
      registration: ac.r || '',
      type: 'aircraft',
      source: 'adsb.fi',
      updatedAt: Date.now()
    }));
}

export function normalizeOpenSky(states) {
  if (!states) return [];
  return states
    .filter(s => s[6] !== null && s[5] !== null)
    .map(s => ({
      id: s[0].trim(),
      callsign: (s[1] || '').trim(),
      lat: s[6],
      lon: s[5],
      alt: s[7] ? Math.round(s[7] * 3.28084) : 0, // m → ft
      speed: s[9] ? Math.round(s[9] * 1.94384) : 0, // m/s → knots
      heading: s[10] || 0,
      aircraftType: 'UNKN',
      registration: '',
      type: 'aircraft',
      source: 'opensky',
      updatedAt: Date.now()
    }));
}

export async function fetchAircraft() {
  const cached = cache.get('aircraft');
  if (cached) return cached;

  let aircraft = [];

  // Primary: adsb.fi
  try {
    const res = await fetch('https://api.adsb.fi/v1/mil');
    if (res.ok) {
      const data = await res.json();
      aircraft = normalizeAdsbFi(data.ac || []);
    }
  } catch (err) {
    console.warn('[aircraft] adsb.fi failed, trying fallback:', err.message);
  }

  // Fallback: adsb.lol
  if (aircraft.length === 0) {
    try {
      const res = await fetch('https://api.adsb.lol/v2/mil');
      if (res.ok) {
        const data = await res.json();
        aircraft = normalizeAdsbFi(data.ac || []);
      }
    } catch (err) {
      console.warn('[aircraft] adsb.lol failed:', err.message);
    }
  }

  // Last resort: OpenSky anonymous (all flights, filter military)
  if (aircraft.length === 0) {
    try {
      const res = await fetch('https://opensky-network.org/api/states/all');
      if (res.ok) {
        const data = await res.json();
        const all = normalizeOpenSky(data.states);
        aircraft = filterMilitary(all);
      }
    } catch (err) {
      console.warn('[aircraft] OpenSky failed:', err.message);
    }
  }

  cache.set('aircraft', aircraft);
  return aircraft;
}
```

**Step 3: Run tests — expect PASS**

```bash
cd sentinel/backend && npm test
```

**Step 4: Add aircraft route to `sentinel/backend/src/routes/api.js`**

```js
import { fetchAircraft } from '../services/aircraft.js';

apiRouter.get('/aircraft', async (req, res) => {
  try {
    const data = await fetchAircraft();
    res.json({ count: data.length, aircraft: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
```

**Step 5: Commit**

```bash
git add sentinel/backend/src/services/aircraft.js sentinel/backend/src/routes/api.js
git commit -m "feat: aircraft service with adsb.fi + OpenSky fallback"
```

---

### Task 6: Naval / AIS service

**Files:**
- Create: `sentinel/backend/src/services/vessels.js`
- Test: `sentinel/backend/src/__tests__/vessels.test.js`

**Step 1: Write the failing test**

```js
// sentinel/backend/src/__tests__/vessels.test.js
import { normalizeAisMessage, isWarship } from '../services/vessels.js';

test('normalizeAisMessage maps AIS WebSocket message to standard format', () => {
  const msg = {
    MessageType: 'PositionReport',
    Message: {
      PositionReport: {
        UserID: 123456789,
        Latitude: 36.5, Longitude: -10.2,
        Sog: 14.5, Cog: 180, TrueHeading: 182,
        NavigationalStatus: 0
      }
    },
    MetaData: { MMSI: 123456789, ShipName: 'USS GERALD R FORD', latitude: 36.5, longitude: -10.2 }
  };
  const result = normalizeAisMessage(msg);
  expect(result).toMatchObject({
    id: '123456789', name: 'USS GERALD R FORD',
    lat: 36.5, lon: -10.2, speed: 14.5,
    type: 'vessel', source: 'aisstream'
  });
});

test('isWarship returns true for vessel types 35 and 37', () => {
  expect(isWarship(35)).toBe(true); // Military ops
  expect(isWarship(37)).toBe(true); // Pleasure craft (ignored — included by name)
  expect(isWarship(70)).toBe(false); // Cargo
});
```

Run: Expected FAIL

**Step 2: Create `sentinel/backend/src/services/vessels.js`**

```js
import NodeCache from 'node-cache';
import { getConfig } from '../config.js';

const cache = new NodeCache({ stdTTL: 60 });
const vesselStore = new Map(); // live vessel positions from WS stream

// AIS ship type codes for warships/naval vessels
export function isWarship(shipType) {
  return shipType >= 35 && shipType <= 36;
}

export function normalizeAisMessage(msg) {
  const meta = msg.MetaData || {};
  const pos = msg.Message?.PositionReport || msg.Message?.StandardClassBPositionReport || {};
  return {
    id: String(meta.MMSI || pos.UserID),
    name: (meta.ShipName || 'UNKNOWN').trim(),
    lat: meta.latitude || pos.Latitude,
    lon: meta.longitude || pos.Longitude,
    speed: pos.Sog || 0,
    heading: pos.TrueHeading || pos.Cog || 0,
    navStatus: pos.NavigationalStatus,
    type: 'vessel',
    source: 'aisstream',
    updatedAt: Date.now()
  };
}

export function startAisStream() {
  const config = getConfig();
  if (!config.aisstream) {
    console.warn('[vessels] No aisstream API key — naval tracking disabled');
    return;
  }

  const { WebSocket } = await import('ws');
  const ws = new WebSocket('wss://stream.aisstream.io/v0/stream');

  ws.on('open', () => {
    ws.send(JSON.stringify({
      APIKey: config.aisstream,
      BoundingBoxes: [[[-90, -180], [90, 180]]],
      FilterMessageTypes: ['PositionReport']
    }));
    console.log('[vessels] AIS stream connected');
  });

  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data);
      const vessel = normalizeAisMessage(msg);
      if (vessel.lat && vessel.lon) vesselStore.set(vessel.id, vessel);
    } catch {}
  });

  ws.on('close', () => {
    console.warn('[vessels] AIS stream closed — reconnecting in 5s');
    setTimeout(startAisStream, 5000);
  });
}

export async function fetchVessels() {
  const cached = cache.get('vessels');
  if (cached) return cached;

  const vessels = Array.from(vesselStore.values())
    .filter(v => Date.now() - v.updatedAt < 600000); // 10 min max age

  // Fallback: Marine Cadastre (US AIS, no key needed)
  if (vessels.length === 0) {
    try {
      const res = await fetch(
        'https://services.arcgis.com/P3ePLMYs2RVChkJx/arcgis/rest/services/AIS_2023_06_30/FeatureServer/0/query?where=1%3D1&outFields=*&resultRecordCount=500&f=json'
      );
      if (res.ok) {
        const data = await res.json();
        return (data.features || []).map(f => ({
          id: String(f.attributes.MMSI),
          name: f.attributes.VesselName || 'UNKNOWN',
          lat: f.geometry?.y, lon: f.geometry?.x,
          speed: f.attributes.SOG || 0,
          heading: f.attributes.COG || 0,
          type: 'vessel', source: 'marine_cadastre',
          updatedAt: Date.now()
        })).filter(v => v.lat && v.lon);
      }
    } catch (err) {
      console.warn('[vessels] Marine Cadastre failed:', err.message);
    }
  }

  cache.set('vessels', vessels);
  return vessels;
}
```

**Step 3: Run tests — expect PASS**

```bash
cd sentinel/backend && npm test
```

**Step 4: Add vessel route to `sentinel/backend/src/routes/api.js`**

```js
import { fetchVessels } from '../services/vessels.js';

apiRouter.get('/vessels', async (req, res) => {
  try {
    const data = await fetchVessels();
    res.json({ count: data.length, vessels: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
```

**Step 5: Commit**

```bash
git add sentinel/backend/src/services/vessels.js sentinel/backend/src/routes/api.js
git commit -m "feat: naval AIS service with aisstream WebSocket + Marine Cadastre fallback"
```

---

### Task 7: Conflict events service (ACLED + GDELT + NASA FIRMS)

**Files:**
- Create: `sentinel/backend/src/services/conflicts.js`
- Test: `sentinel/backend/src/__tests__/conflicts.test.js`

**Step 1: Write the failing test**

```js
// sentinel/backend/src/__tests__/conflicts.test.js
import { normalizeAcledEvent, normalizeGdeltEvent, normalizeFirmsEvent } from '../services/conflicts.js';

test('normalizeAcledEvent maps to standard format', () => {
  const raw = {
    event_id_cnty: 'SYR001', event_date: '2026-02-28',
    event_type: 'Explosions/Remote violence',
    sub_event_type: 'Air/drone strike',
    actor1: 'Military Forces of Russia', country: 'Syria',
    latitude: '35.5', longitude: '37.2',
    fatalities: '3', notes: 'Strike near Aleppo'
  };
  const result = normalizeAcledEvent(raw);
  expect(result).toMatchObject({
    id: 'SYR001', lat: 35.5, lon: 37.2,
    type: 'conflict', subtype: 'airstrike',
    country: 'Syria', fatalities: 3,
    source: 'acled'
  });
});

test('normalizeFirmsEvent maps NASA thermal anomaly', () => {
  const raw = { latitude: '33.1', longitude: '44.2', brightness: '340.5', frp: '25.3', acq_date: '2026-02-28' };
  const result = normalizeFirmsEvent(raw);
  expect(result).toMatchObject({
    lat: 33.1, lon: 44.2, type: 'firms', source: 'nasa_firms'
  });
});
```

Expected: FAIL

**Step 2: Create `sentinel/backend/src/services/conflicts.js`**

```js
import fetch from 'node-fetch';
import NodeCache from 'node-cache';
import { getConfig } from '../config.js';

const cache = new NodeCache({ stdTTL: 1800 }); // 30 min

const AIRSTRIKE_KEYWORDS = ['air/drone strike', 'airstrike', 'drone', 'missile', 'bombing'];

function detectSubtype(eventType, subType) {
  const combined = `${eventType} ${subType}`.toLowerCase();
  if (AIRSTRIKE_KEYWORDS.some(k => combined.includes(k))) return 'airstrike';
  if (combined.includes('explosion')) return 'explosion';
  if (combined.includes('battle')) return 'battle';
  if (combined.includes('protest')) return 'protest';
  return 'incident';
}

export function normalizeAcledEvent(raw) {
  return {
    id: raw.event_id_cnty,
    lat: parseFloat(raw.latitude),
    lon: parseFloat(raw.longitude),
    date: raw.event_date,
    type: 'conflict',
    subtype: detectSubtype(raw.event_type, raw.sub_event_type),
    eventType: raw.event_type,
    subEventType: raw.sub_event_type,
    actor: raw.actor1,
    country: raw.country,
    fatalities: parseInt(raw.fatalities) || 0,
    description: raw.notes,
    source: 'acled',
    updatedAt: Date.now()
  };
}

export function normalizeGdeltEvent(raw) {
  return {
    id: `gdelt_${raw.GLOBALEVENTID}`,
    lat: parseFloat(raw.ActionGeo_Lat),
    lon: parseFloat(raw.ActionGeo_Long),
    date: raw.SQLDATE,
    type: 'conflict',
    subtype: 'incident',
    country: raw.ActionGeo_CountryCode,
    description: raw.SOURCEURL,
    goldsteinScale: parseFloat(raw.GoldsteinScale) || 0,
    source: 'gdelt',
    updatedAt: Date.now()
  };
}

export function normalizeFirmsEvent(raw) {
  return {
    id: `firms_${raw.latitude}_${raw.longitude}_${raw.acq_date}`,
    lat: parseFloat(raw.latitude),
    lon: parseFloat(raw.longitude),
    date: raw.acq_date,
    type: 'firms',
    subtype: 'thermal',
    brightness: parseFloat(raw.brightness),
    frp: parseFloat(raw.frp), // fire radiative power
    description: `Thermal anomaly FRP: ${raw.frp} MW`,
    source: 'nasa_firms',
    updatedAt: Date.now()
  };
}

async function fetchAcled() {
  const config = getConfig();
  if (!config.acled) return [];
  try {
    const url = `https://api.acleddata.com/acled/read?key=${config.acled}&email=${config.acled_email}&limit=500&event_date=${getYesterday()}&event_date_where=BETWEEN&event_date_end=${getToday()}`;
    const res = await fetch(url);
    const data = await res.json();
    return (data.data || []).map(normalizeAcledEvent).filter(e => e.lat && e.lon);
  } catch (err) {
    console.warn('[conflicts] ACLED failed:', err.message);
    return [];
  }
}

async function fetchGdelt() {
  try {
    const url = 'https://api.gdeltproject.org/api/v2/events/query?query=conflict%20military&mode=artlist&maxrecords=250&format=json';
    const res = await fetch(url, { timeout: 10000 });
    const data = await res.json();
    return (data.articles || [])
      .filter(e => e.ActionGeo_Lat && e.ActionGeo_Long)
      .map(normalizeGdeltEvent);
  } catch (err) {
    console.warn('[conflicts] GDELT failed:', err.message);
    return [];
  }
}

async function fetchFirms() {
  try {
    // FIRMS VIIRS 24h data (no key needed for basic CSV)
    const url = 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/suomi-npp-viirs-c2/csv/SUOMI_VIIRS_C2_Global_24h.csv';
    const res = await fetch(url);
    const text = await res.text();
    const lines = text.trim().split('\n');
    const headers = lines[0].split(',');
    return lines.slice(1).map(line => {
      const values = line.split(',');
      const obj = {};
      headers.forEach((h, i) => { obj[h.trim()] = values[i]?.trim(); });
      return normalizeFirmsEvent(obj);
    }).filter(e => e.lat && e.lon && e.frp > 50); // FRP > 50MW = significant
  } catch (err) {
    console.warn('[conflicts] NASA FIRMS failed:', err.message);
    return [];
  }
}

function getToday() { return new Date().toISOString().slice(0, 10); }
function getYesterday() {
  const d = new Date(); d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

export async function fetchConflicts() {
  const cached = cache.get('conflicts');
  if (cached) return cached;

  const [acled, gdelt, firms] = await Promise.allSettled([
    fetchAcled(), fetchGdelt(), fetchFirms()
  ]);

  const events = [
    ...(acled.value || []),
    ...(gdelt.value || []),
    ...(firms.value || [])
  ];

  cache.set('conflicts', events);
  return events;
}
```

**Step 3: Run tests — expect PASS**

```bash
cd sentinel/backend && npm test
```

**Step 4: Add conflict route to `sentinel/backend/src/routes/api.js`**

```js
import { fetchConflicts } from '../services/conflicts.js';

apiRouter.get('/conflicts', async (req, res) => {
  try {
    const data = await fetchConflicts();
    res.json({ count: data.length, events: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

apiRouter.get('/firms', async (req, res) => {
  try {
    const data = await fetchConflicts();
    const firms = data.filter(e => e.source === 'nasa_firms');
    res.json({ count: firms.length, events: firms });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
```

**Step 5: Commit**

```bash
git add sentinel/backend/src/services/conflicts.js sentinel/backend/src/routes/api.js
git commit -m "feat: conflict events service — ACLED + GDELT + NASA FIRMS"
```

---

### Task 8: News service (RSS + Guardian API)

**Files:**
- Create: `sentinel/backend/src/services/news.js`
- Test: `sentinel/backend/src/__tests__/news.test.js`

**Step 1: Write the failing test**

```js
// sentinel/backend/src/__tests__/news.test.js
import { normalizeRssItem, filterConflictNews } from '../services/news.js';

test('normalizeRssItem maps RSS item to standard format', () => {
  const item = {
    title: 'Ukraine war: Drone strike hits Kyiv',
    link: 'https://bbc.com/news/123',
    pubDate: '2026-02-28T10:00:00Z',
    contentSnippet: 'Ukrainian officials said...'
  };
  const result = normalizeRssItem(item, 'bbc');
  expect(result).toMatchObject({
    title: 'Ukraine war: Drone strike hits Kyiv',
    url: 'https://bbc.com/news/123',
    source: 'bbc',
    type: 'news'
  });
  expect(result.publishedAt).toBeDefined();
});

test('filterConflictNews filters out non-conflict articles', () => {
  const items = [
    { title: 'Airstrike kills 5 in Gaza', source: 'bbc' },
    { title: 'Celebrity wedding news', source: 'bbc' },
    { title: 'Military forces advance on city', source: 'reuters' }
  ];
  const result = filterConflictNews(items);
  expect(result).toHaveLength(2);
});
```

Expected: FAIL

**Step 2: Create `sentinel/backend/src/services/news.js`**

```js
import Parser from 'rss-parser';
import fetch from 'node-fetch';
import NodeCache from 'node-cache';
import { getConfig } from '../config.js';

const cache = new NodeCache({ stdTTL: 300 }); // 5 min
const parser = new Parser();

const CONFLICT_KEYWORDS = [
  'war', 'conflict', 'military', 'strike', 'airstrike', 'missile',
  'troops', 'battle', 'forces', 'nato', 'army', 'navy', 'attack',
  'ceasefire', 'offensive', 'invasion', 'drone', 'explosion',
  'artillery', 'frontline', 'casualties', 'killed', 'wounded'
];

const RSS_FEEDS = [
  { url: 'https://feeds.bbci.co.uk/news/world/rss.xml', source: 'bbc' },
  { url: 'https://feeds.reuters.com/reuters/topNews', source: 'reuters' },
  { url: 'https://www.aljazeera.com/xml/rss/all.xml', source: 'aljazeera' },
  { url: 'https://feeds.skynews.com/feeds/rss/world.xml', source: 'skynews' },
  { url: 'https://www.nato.int/cps/en/natolive/news.rss', source: 'nato' },
  { url: 'https://www.state.gov/rss-feeds/press-releases/', source: 'state_dept' }
];

export function normalizeRssItem(item, source) {
  return {
    id: `${source}_${item.link}`,
    title: item.title,
    url: item.link,
    description: item.contentSnippet || item.summary || '',
    publishedAt: item.pubDate || item.isoDate || new Date().toISOString(),
    source,
    type: 'news'
  };
}

export function filterConflictNews(items) {
  return items.filter(item => {
    const text = `${item.title} ${item.description || ''}`.toLowerCase();
    return CONFLICT_KEYWORDS.some(kw => text.includes(kw));
  });
}

async function fetchRssFeeds() {
  const results = await Promise.allSettled(
    RSS_FEEDS.map(async ({ url, source }) => {
      const feed = await parser.parseURL(url);
      return feed.items.map(item => normalizeRssItem(item, source));
    })
  );
  return results.flatMap(r => r.value || []);
}

async function fetchGuardian() {
  const config = getConfig();
  if (!config.guardian) return [];
  try {
    const url = `https://content.guardianapis.com/search?q=military+conflict+war&section=world&api-key=${config.guardian}&page-size=50&show-fields=trailText`;
    const res = await fetch(url);
    const data = await res.json();
    return (data.response?.results || []).map(a => ({
      id: a.id,
      title: a.webTitle,
      url: a.webUrl,
      description: a.fields?.trailText || '',
      publishedAt: a.webPublicationDate,
      source: 'guardian',
      type: 'news'
    }));
  } catch (err) {
    console.warn('[news] Guardian failed:', err.message);
    return [];
  }
}

export async function fetchNews() {
  const cached = cache.get('news');
  if (cached) return cached;

  const [rss, guardian] = await Promise.allSettled([fetchRssFeeds(), fetchGuardian()]);

  const all = [
    ...(rss.value || []),
    ...(guardian.value || [])
  ];

  const filtered = filterConflictNews(all)
    .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt))
    .slice(0, 100);

  cache.set('news', filtered);
  return filtered;
}
```

**Step 3: Run tests — expect PASS**

```bash
cd sentinel/backend && npm test
```

**Step 4: Add news route to `sentinel/backend/src/routes/api.js`**

```js
import { fetchNews } from '../services/news.js';

apiRouter.get('/news', async (req, res) => {
  try {
    const data = await fetchNews();
    res.json({ count: data.length, articles: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
```

**Step 5: Commit**

```bash
git add sentinel/backend/src/services/news.js sentinel/backend/src/routes/api.js
git commit -m "feat: news service — RSS feeds + Guardian API"
```

---

### Task 9: Carriers curated data + WebSocket server

**Files:**
- Create: `sentinel/backend/data/carriers.json`
- Create: `sentinel/backend/src/services/carriers.js`
- Create: `sentinel/backend/src/websocket.js`

**Step 1: Create `sentinel/backend/data/carriers.json`**

```json
[
  {
    "id": "CVN-78", "name": "USS Gerald R. Ford", "class": "Ford",
    "lat": 36.5, "lon": -10.2, "heading": 180, "speed": 12,
    "strike_group": ["DDG-51", "DDG-55", "CG-54"],
    "theater": "Mediterranean", "status": "Deployed",
    "lastUpdated": "2026-03-01", "source": "USNI News"
  },
  {
    "id": "CVN-69", "name": "USS Dwight D. Eisenhower", "class": "Nimitz",
    "lat": 24.0, "lon": 57.5, "heading": 90, "speed": 0,
    "strike_group": ["DDG-52", "DDG-70"],
    "theater": "5th Fleet / Arabian Sea", "status": "Deployed",
    "lastUpdated": "2026-03-01", "source": "USNI News"
  },
  {
    "id": "CVN-73", "name": "USS George Washington", "class": "Nimitz",
    "lat": 13.5, "lon": 144.8, "heading": 0, "speed": 0,
    "strike_group": ["DDG-54", "DDG-76"],
    "theater": "7th Fleet / Western Pacific", "status": "Deployed",
    "lastUpdated": "2026-03-01", "source": "USNI News"
  }
]
```

**Step 2: Create `sentinel/backend/src/services/carriers.js`**

```js
import { readFileSync } from 'fs';
import { createRequire } from 'module';

const DATA_PATH = new URL('../../data/carriers.json', import.meta.url).pathname;

export function getCarriers() {
  try {
    return JSON.parse(readFileSync(DATA_PATH, 'utf8'));
  } catch {
    return [];
  }
}
```

**Step 3: Create `sentinel/backend/src/websocket.js`**

```js
import { WebSocketServer } from 'ws';
import { fetchAircraft } from './services/aircraft.js';
import { fetchVessels } from './services/vessels.js';

const clients = new Set();

export function setupWebSocket(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    clients.add(ws);
    console.log(`[ws] Client connected (${clients.size} total)`);

    ws.on('close', () => {
      clients.delete(ws);
      console.log(`[ws] Client disconnected (${clients.size} total)`);
    });

    // Send initial data burst on connect
    sendUpdate(ws);
  });

  // Push updates every 30 seconds
  setInterval(broadcastUpdate, 30000);

  return wss;
}

async function sendUpdate(ws) {
  if (ws.readyState !== 1) return; // OPEN
  try {
    const [aircraft, vessels] = await Promise.all([fetchAircraft(), fetchVessels()]);
    ws.send(JSON.stringify({ type: 'update', aircraft, vessels, timestamp: Date.now() }));
  } catch (err) {
    console.warn('[ws] sendUpdate error:', err.message);
  }
}

async function broadcastUpdate() {
  if (clients.size === 0) return;
  try {
    const [aircraft, vessels] = await Promise.all([fetchAircraft(), fetchVessels()]);
    const msg = JSON.stringify({ type: 'update', aircraft, vessels, timestamp: Date.now() });
    clients.forEach(ws => { if (ws.readyState === 1) ws.send(msg); });
  } catch (err) {
    console.warn('[ws] broadcastUpdate error:', err.message);
  }
}
```

**Step 4: Update `sentinel/backend/src/server.js` to add WebSocket + carriers route**

```js
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { apiRouter } from './routes/api.js';
import { setupWebSocket } from './websocket.js';
import { getCarriers } from './services/carriers.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/api', apiRouter);
  return app;
}

// Add carriers to apiRouter
import { apiRouter as router } from './routes/api.js';
router.get('/carriers', (req, res) => {
  res.json({ carriers: getCarriers() });
});

if (process.env.NODE_ENV !== 'test') {
  const app = createApp();
  const server = createServer(app);
  setupWebSocket(server);
  const PORT = process.env.PORT || 3001;
  server.listen(PORT, () => console.log(`SENTINEL backend running on :${PORT}`));
}
```

**Step 5: Commit**

```bash
git add sentinel/backend/data/ sentinel/backend/src/services/carriers.js sentinel/backend/src/websocket.js sentinel/backend/src/server.js
git commit -m "feat: carriers curated data + WebSocket broadcast server"
```

---

## Phase 3 — Frontend Components

### Task 10: TopBar with UTC clock

**Files:**
- Create: `sentinel/frontend/src/components/TopBar/TopBar.jsx`
- Create: `sentinel/frontend/src/components/TopBar/TopBar.module.css`
- Test: `sentinel/frontend/src/components/TopBar/TopBar.test.jsx`

**Step 1: Write the failing test**

```jsx
// sentinel/frontend/src/components/TopBar/TopBar.test.jsx
import { render, screen, act } from '@testing-library/react';
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import TopBar from './TopBar.jsx';

describe('TopBar', () => {
  test('renders SENTINEL logo', () => {
    render(<TopBar sources={{}} onSettingsClick={() => {}} />);
    expect(screen.getByText(/SENTINEL/)).toBeInTheDocument();
  });

  test('renders UTC clock with Z suffix', () => {
    render(<TopBar sources={{}} onSettingsClick={() => {}} />);
    expect(screen.getByTestId('utc-clock').textContent).toMatch(/Z$/);
  });

  test('settings button triggers callback', async () => {
    const handler = vi.fn();
    render(<TopBar sources={{}} onSettingsClick={handler} />);
    screen.getByTestId('settings-btn').click();
    expect(handler).toHaveBeenCalled();
  });
});
```

Run: `cd sentinel/frontend && npm test`
Expected: FAIL

**Step 2: Create `sentinel/frontend/src/components/TopBar/TopBar.jsx`**

```jsx
import { useState, useEffect } from 'react';
import styles from './TopBar.module.css';

function UTCClock() {
  const [time, setTime] = useState('');
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const h = String(now.getUTCHours()).padStart(2, '0');
      const m = String(now.getUTCMinutes()).padStart(2, '0');
      const s = String(now.getUTCSeconds()).padStart(2, '0');
      setTime(`UTC ${h}:${m}:${s} Z`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return <span className={styles.clock} data-testid="utc-clock">{time}</span>;
}

function SourceDot({ active }) {
  return <span className={`${styles.dot} ${active ? styles.dotActive : styles.dotInactive}`} />;
}

export default function TopBar({ sources, onSettingsClick }) {
  const sourceList = Object.entries(sources);
  const activeCount = sourceList.filter(([, v]) => v).length;

  return (
    <header className={styles.topbar}>
      <div className={styles.left}>
        <span className={styles.logo}>◈ SENTINEL</span>
        <span className={styles.subtitle}>GLOBAL AWARENESS SYSTEM</span>
      </div>
      <div className={styles.center}>
        {sourceList.length > 0 && (
          <span className={styles.sources}>
            {sourceList.map(([key, active]) => (
              <SourceDot key={key} active={active} />
            ))}
            <span className={styles.sourceCount}>{activeCount}/{sourceList.length} FEEDS</span>
          </span>
        )}
      </div>
      <div className={styles.right}>
        <UTCClock />
        <button
          className={styles.settingsBtn}
          data-testid="settings-btn"
          onClick={onSettingsClick}
          aria-label="Settings"
        >⚙</button>
      </div>
    </header>
  );
}
```

**Step 3: Create `sentinel/frontend/src/components/TopBar/TopBar.module.css`**

```css
.topbar {
  display: flex; align-items: center;
  height: 48px; padding: 0 20px;
  background: var(--bg-panel);
  border-bottom: 1px solid var(--border-cyan-bright);
  flex-shrink: 0;
  gap: 16px;
}
.left { display: flex; align-items: center; gap: 12px; }
.center { flex: 1; display: flex; justify-content: center; align-items: center; }
.right { display: flex; align-items: center; gap: 12px; }

.logo {
  font-family: var(--font-header);
  font-size: 18px; font-weight: 900;
  color: var(--accent-cyan);
  text-shadow: var(--glow-cyan);
  letter-spacing: 4px;
}
.subtitle {
  font-family: var(--font-header);
  font-size: 10px; color: var(--text-secondary);
  letter-spacing: 3px;
}
.clock {
  font-family: var(--font-data);
  font-size: 13px; color: var(--accent-cyan);
  letter-spacing: 2px;
}
.sources { display: flex; align-items: center; gap: 4px; }
.dot { width: 6px; height: 6px; border-radius: 50%; display: inline-block; }
.dotActive { background: var(--accent-naval); box-shadow: var(--glow-naval); }
.dotInactive { background: var(--text-dim); }
.sourceCount { font-size: 10px; color: var(--text-secondary); margin-left: 6px; letter-spacing: 1px; }

.settingsBtn {
  background: none; border: 1px solid var(--border-cyan);
  color: var(--accent-cyan); cursor: pointer;
  width: 28px; height: 28px; border-radius: 4px;
  font-size: 14px; display: flex; align-items: center; justify-content: center;
  transition: all 0.2s;
}
.settingsBtn:hover { background: var(--border-cyan); box-shadow: var(--glow-cyan); }
```

**Step 4: Run tests — expect PASS**

```bash
cd sentinel/frontend && npm test
```

**Step 5: Commit**

```bash
git add sentinel/frontend/src/components/TopBar/
git commit -m "feat: TopBar component with UTC clock + source status dots"
```

---

### Task 11: Globe component (globe.gl)

**Files:**
- Create: `sentinel/frontend/src/components/Globe/Globe.jsx`
- Create: `sentinel/frontend/src/components/Globe/Globe.module.css`

Note: globe.gl uses Three.js WebGL rendering — skip unit tests for the canvas/3D layer. Manual verification in browser.

**Step 1: Create `sentinel/frontend/src/components/Globe/Globe.jsx`**

```jsx
import { useEffect, useRef, useCallback } from 'react';
import styles from './Globe.module.css';

// Lazy-load globe.gl to avoid SSR issues
let GlobeLib = null;

const MARKER_COLORS = {
  aircraft: '#ffd700',
  vessel: '#00ff88',
  carrier: '#00d4ff',
  conflict: '#ff4444',
  firms: '#ff6b35'
};

export default function Globe({ aircraft, vessels, carriers, conflicts, firms, onAssetClick }) {
  const mountRef = useRef(null);
  const globeRef = useRef(null);

  const initGlobe = useCallback(async () => {
    if (!mountRef.current || globeRef.current) return;
    const { default: Globe } = await import('globe.gl');

    const globe = Globe()(mountRef.current)
      .globeImageUrl(null)
      .backgroundColor('#13151a')
      .showGraticules(true)
      .atmosphereColor('#00d4ff')
      .atmosphereAltitude(0.12);

    // Dark custom globe colors via canvas
    globe.globeMaterial().color.set('#0d1b2a');

    // Radar sweep animation via custom layer
    globe.customLayerData([{ lat: 0, lng: 0 }])
      .customThreeObject(() => {
        // Radar sweep ring — Three.js mesh added to globe scene
        return null; // Placeholder: implemented in Task 12
      });

    globeRef.current = globe;

    // Handle resize
    const ro = new ResizeObserver(() => {
      globe.width(mountRef.current.clientWidth);
      globe.height(mountRef.current.clientHeight);
    });
    ro.observe(mountRef.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => { initGlobe(); }, [initGlobe]);

  // Update points layer when data changes
  useEffect(() => {
    if (!globeRef.current) return;
    const allPoints = [
      ...(aircraft || []).map(a => ({ ...a, color: MARKER_COLORS.aircraft, size: 0.3 })),
      ...(vessels || []).map(v => ({ ...v, color: MARKER_COLORS.vessel, size: 0.4 })),
      ...(carriers || []).map(c => ({ ...c, color: MARKER_COLORS.carrier, size: 0.7 })),
    ];
    globeRef.current
      .pointsData(allPoints)
      .pointLat('lat').pointLng('lon')
      .pointColor('color').pointRadius('size')
      .pointAltitude(0.01)
      .onPointClick(onAssetClick);
  }, [aircraft, vessels, carriers, onAssetClick]);

  // Update rings for conflict zones
  useEffect(() => {
    if (!globeRef.current) return;
    const rings = [
      ...(conflicts || []).map(c => ({
        lat: c.lat, lng: c.lon,
        maxR: 2, propagationSpeed: 1.5,
        repeatPeriod: 1200, color: MARKER_COLORS.conflict
      })),
      ...(firms || []).map(f => ({
        lat: f.lat, lng: f.lon,
        maxR: 1.5, propagationSpeed: 2,
        repeatPeriod: 800, color: MARKER_COLORS.firms
      }))
    ];
    globeRef.current
      .ringsData(rings)
      .ringLat('lat').ringLng('lng')
      .ringMaxRadius('maxR')
      .ringPropagationSpeed('propagationSpeed')
      .ringRepeatPeriod('repeatPeriod')
      .ringColor(d => () => d.color);
  }, [conflicts, firms]);

  return <div ref={mountRef} className={styles.globe} />;
}
```

**Step 2: Create `sentinel/frontend/src/components/Globe/Globe.module.css`**

```css
.globe {
  width: 100%; height: 100%;
  background: var(--bg-primary);
  position: relative;
}
```

**Step 3: Verify globe renders in browser**

```bash
cd sentinel/frontend && npm run dev
```
Open browser — globe should render as dark 3D sphere with graticule lines, cyan atmosphere glow.

**Step 4: Commit**

```bash
git add sentinel/frontend/src/components/Globe/
git commit -m "feat: globe.gl 3D globe with asset points + conflict rings"
```

---

### Task 12: AssetsPanel (left sidebar)

**Files:**
- Create: `sentinel/frontend/src/components/AssetsPanel/AssetsPanel.jsx`
- Create: `sentinel/frontend/src/components/AssetsPanel/AssetsPanel.module.css`
- Test: `sentinel/frontend/src/components/AssetsPanel/AssetsPanel.test.jsx`

**Step 1: Write the failing test**

```jsx
import { render, screen } from '@testing-library/react';
import { describe, test, expect } from 'vitest';
import AssetsPanel from './AssetsPanel.jsx';

describe('AssetsPanel', () => {
  const mockData = {
    aircraft: [{ id: 'ae1234', callsign: 'RCH123', lat: 40, lon: -75, alt: 35000, speed: 480, heading: 270, type: 'aircraft' }],
    vessels: [{ id: '123456789', name: 'USS FORD', lat: 36, lon: -10, speed: 12, type: 'vessel' }],
    carriers: [{ id: 'CVN-78', name: 'USS Gerald R. Ford', lat: 36, lon: -10, theater: 'Mediterranean', type: 'carrier' }],
    selected: null
  };

  test('renders asset counts', () => {
    render(<AssetsPanel {...mockData} onSelect={() => {}} />);
    expect(screen.getByText(/1 AIRCRAFT/i)).toBeInTheDocument();
    expect(screen.getByText(/1 VESSEL/i)).toBeInTheDocument();
  });

  test('renders selected asset detail when asset is selected', () => {
    render(<AssetsPanel {...mockData} selected={mockData.aircraft[0]} onSelect={() => {}} />);
    expect(screen.getByText('RCH123')).toBeInTheDocument();
  });
});
```

Expected: FAIL

**Step 2: Create `sentinel/frontend/src/components/AssetsPanel/AssetsPanel.jsx`**

```jsx
import styles from './AssetsPanel.module.css';

function AssetRow({ asset, onSelect }) {
  const label = asset.callsign || asset.name || asset.id;
  return (
    <div className={styles.assetRow} onClick={() => onSelect(asset)}>
      <span className={`${styles.dot} ${styles[asset.type]}`} />
      <span className={styles.assetLabel}>{label}</span>
      {asset.alt && <span className={styles.assetMeta}>{Math.round(asset.alt / 1000)}k ft</span>}
      {asset.theater && <span className={styles.assetMeta}>{asset.theater}</span>}
    </div>
  );
}

function Section({ title, count, color, children, defaultOpen = false }) {
  return (
    <details className={styles.section} open={defaultOpen}>
      <summary className={styles.sectionHeader}>
        <span className={styles.sectionDot} style={{ background: color }} />
        <span>{title}</span>
        <span className={styles.count}>{count}</span>
      </summary>
      <div className={styles.sectionBody}>{children}</div>
    </details>
  );
}

function SelectedCard({ asset }) {
  if (!asset) return null;
  const rows = [
    ['ID', asset.id],
    ['TYPE', asset.type?.toUpperCase()],
    ['LAT/LON', `${asset.lat?.toFixed(2)}° / ${asset.lon?.toFixed(2)}°`],
    asset.alt && ['ALT', `${asset.alt.toLocaleString()} ft`],
    asset.speed && ['SPEED', `${Math.round(asset.speed)} kt`],
    asset.heading && ['HDG', `${Math.round(asset.heading)}°`],
    asset.theater && ['THEATER', asset.theater],
    asset.country && ['COUNTRY', asset.country],
  ].filter(Boolean);

  return (
    <div className={styles.selectedCard}>
      <div className={styles.selectedTitle}>{asset.callsign || asset.name || asset.id}</div>
      {rows.map(([label, value]) => (
        <div key={label} className={styles.selectedRow}>
          <span className={styles.selectedLabel}>{label}</span>
          <span className={styles.selectedValue}>{value}</span>
        </div>
      ))}
    </div>
  );
}

export default function AssetsPanel({ aircraft, vessels, carriers, selected, onSelect }) {
  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>ASSETS</div>

      {selected && <SelectedCard asset={selected} />}

      <Section title={`${(carriers || []).length} CARRIER`} count="" color="var(--accent-cyan)" defaultOpen>
        {(carriers || []).map(c => <AssetRow key={c.id} asset={c} onSelect={onSelect} />)}
      </Section>

      <Section title={`${(vessels || []).length} VESSEL`} count="" color="var(--accent-naval)">
        {(vessels || []).slice(0, 50).map(v => <AssetRow key={v.id} asset={v} onSelect={onSelect} />)}
      </Section>

      <Section title={`${(aircraft || []).length} AIRCRAFT`} count="" color="var(--accent-aircraft)">
        {(aircraft || []).slice(0, 100).map(a => <AssetRow key={a.id} asset={a} onSelect={onSelect} />)}
      </Section>
    </div>
  );
}
```

**Step 3: Create `sentinel/frontend/src/components/AssetsPanel/AssetsPanel.module.css`**

```css
.panel { height: 100%; display: flex; flex-direction: column; }
.panelHeader {
  font-family: var(--font-header); font-size: 11px;
  color: var(--accent-cyan); letter-spacing: 3px;
  padding: 8px 4px; border-bottom: 1px solid var(--border-cyan);
  margin-bottom: 8px;
}
.section { margin-bottom: 4px; }
.sectionHeader {
  display: flex; align-items: center; gap: 6px;
  font-family: var(--font-header); font-size: 10px;
  color: var(--text-secondary); letter-spacing: 2px;
  cursor: pointer; padding: 6px 4px;
  list-style: none;
}
.sectionHeader::-webkit-details-marker { display: none; }
.sectionDot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.count { margin-left: auto; color: var(--text-dim); }
.sectionBody { padding-left: 8px; }

.assetRow {
  display: flex; align-items: center; gap: 6px;
  padding: 4px 4px; cursor: pointer; border-radius: 3px;
  font-size: 11px;
  transition: background 0.15s;
}
.assetRow:hover { background: var(--bg-panel-hover); }
.dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; }
.aircraft { background: var(--accent-aircraft); }
.vessel { background: var(--accent-naval); }
.carrier { background: var(--accent-cyan); }
.assetLabel { flex: 1; color: var(--text-primary); font-family: var(--font-data); }
.assetMeta { color: var(--text-secondary); font-size: 10px; }

.selectedCard {
  background: var(--bg-panel-hover);
  border: 1px solid var(--border-cyan-bright);
  border-radius: 4px; padding: 10px; margin-bottom: 12px;
}
.selectedTitle {
  font-family: var(--font-header); font-size: 13px;
  color: var(--accent-cyan); margin-bottom: 8px; letter-spacing: 2px;
}
.selectedRow { display: flex; justify-content: space-between; padding: 2px 0; }
.selectedLabel { font-size: 10px; color: var(--text-secondary); letter-spacing: 1px; }
.selectedValue { font-size: 11px; color: var(--text-primary); }
```

**Step 4: Run tests — expect PASS**

```bash
cd sentinel/frontend && npm test
```

**Step 5: Commit**

```bash
git add sentinel/frontend/src/components/AssetsPanel/
git commit -m "feat: AssetsPanel left sidebar with selected asset card"
```

---

### Task 13: ConflictFeed + news ticker (right sidebar)

**Files:**
- Create: `sentinel/frontend/src/components/ConflictFeed/ConflictFeed.jsx`
- Create: `sentinel/frontend/src/components/ConflictFeed/ConflictFeed.module.css`
- Test: `sentinel/frontend/src/components/ConflictFeed/ConflictFeed.test.jsx`

**Step 1: Write the failing test**

```jsx
import { render, screen } from '@testing-library/react';
import { describe, test, expect } from 'vitest';
import ConflictFeed from './ConflictFeed.jsx';

describe('ConflictFeed', () => {
  const mockEvents = [
    { id: '1', country: 'Ukraine', description: 'Airstrike near Kyiv', subtype: 'airstrike', date: '2026-02-28', fatalities: 2, source: 'acled' },
    { id: '2', country: 'Syria', description: 'Artillery exchange', subtype: 'battle', date: '2026-02-27', fatalities: 0, source: 'gdelt' }
  ];
  const mockNews = [
    { id: 'n1', title: 'Ukraine war update', url: 'https://bbc.com/1', publishedAt: '2026-02-28T10:00:00Z', source: 'bbc' }
  ];

  test('renders conflict events', () => {
    render(<ConflictFeed events={mockEvents} news={mockNews} />);
    expect(screen.getByText(/Ukraine/)).toBeInTheDocument();
    expect(screen.getByText(/Syria/)).toBeInTheDocument();
  });

  test('renders news ticker', () => {
    render(<ConflictFeed events={mockEvents} news={mockNews} />);
    expect(screen.getByText(/Ukraine war update/)).toBeInTheDocument();
  });
});
```

Expected: FAIL

**Step 2: Create `sentinel/frontend/src/components/ConflictFeed/ConflictFeed.jsx`**

```jsx
import styles from './ConflictFeed.module.css';

const SUBTYPE_ICONS = {
  airstrike: '✈', battle: '⚔', explosion: '💥',
  protest: '✊', incident: '●', thermal: '🔥'
};

const SUBTYPE_COLORS = {
  airstrike: 'var(--accent-conflict)',
  battle: 'var(--accent-conflict)',
  explosion: 'var(--accent-firms)',
  thermal: 'var(--accent-firms)',
  protest: '#f59e0b',
  incident: 'var(--text-secondary)'
};

function EventRow({ event }) {
  const icon = SUBTYPE_ICONS[event.subtype] || '●';
  const color = SUBTYPE_COLORS[event.subtype] || 'var(--text-secondary)';
  return (
    <div className={styles.eventRow}>
      <span className={styles.eventIcon} style={{ color }}>{icon}</span>
      <div className={styles.eventBody}>
        <div className={styles.eventCountry}>{event.country}</div>
        <div className={styles.eventDesc}>{event.description?.slice(0, 80)}</div>
        <div className={styles.eventMeta}>
          {event.date} · {event.source?.toUpperCase()}
          {event.fatalities > 0 && <span className={styles.fatal}> · {event.fatalities} KIA</span>}
        </div>
      </div>
    </div>
  );
}

function NewsTicker({ news }) {
  if (!news?.length) return null;
  return (
    <div className={styles.ticker}>
      <span className={styles.tickerLabel}>LIVE</span>
      <div className={styles.tickerTrack}>
        <div className={styles.tickerContent}>
          {[...news, ...news].map((n, i) => (
            <a key={i} href={n.url} target="_blank" rel="noopener noreferrer" className={styles.tickerItem}>
              [{n.source?.toUpperCase()}] {n.title}
              <span className={styles.tickerSep}> ◈ </span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ConflictFeed({ events, news }) {
  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>CONFLICT FEED</div>
      <div className={styles.events}>
        {(events || []).slice(0, 50).map(e => (
          <EventRow key={e.id} event={e} />
        ))}
        {(!events || events.length === 0) && (
          <div className={styles.empty}>SCANNING...</div>
        )}
      </div>
      <NewsTicker news={news} />
    </div>
  );
}
```

**Step 3: Create `sentinel/frontend/src/components/ConflictFeed/ConflictFeed.module.css`**

```css
.panel { height: 100%; display: flex; flex-direction: column; overflow: hidden; }
.panelHeader {
  font-family: var(--font-header); font-size: 11px;
  color: var(--accent-conflict); letter-spacing: 3px;
  padding: 8px 4px; border-bottom: 1px solid var(--border-cyan);
  margin-bottom: 8px; flex-shrink: 0;
  text-shadow: var(--glow-conflict);
}
.events { flex: 1; overflow-y: auto; }

.eventRow {
  display: flex; gap: 8px; padding: 8px 4px;
  border-bottom: 1px solid var(--border-cyan);
}
.eventIcon { font-size: 14px; flex-shrink: 0; padding-top: 2px; }
.eventBody { flex: 1; min-width: 0; }
.eventCountry {
  font-family: var(--font-header); font-size: 11px;
  color: var(--text-primary); letter-spacing: 1px; margin-bottom: 2px;
}
.eventDesc { font-size: 11px; color: var(--text-secondary); line-height: 1.4; margin-bottom: 3px; }
.eventMeta { font-size: 10px; color: var(--text-dim); }
.fatal { color: var(--accent-conflict); }
.empty { color: var(--text-dim); font-family: var(--font-header); font-size: 11px; padding: 16px; text-align: center; letter-spacing: 2px; }

.ticker {
  display: flex; align-items: center; gap: 8px;
  height: 32px; background: var(--bg-panel-hover);
  border-top: 1px solid var(--border-cyan-bright);
  overflow: hidden; flex-shrink: 0;
}
.tickerLabel {
  font-family: var(--font-header); font-size: 10px;
  color: var(--accent-conflict); letter-spacing: 2px;
  padding: 0 8px; flex-shrink: 0;
  animation: blink 1s step-end infinite;
}
@keyframes blink { 50% { opacity: 0; } }
.tickerTrack { flex: 1; overflow: hidden; }
.tickerContent {
  display: flex; white-space: nowrap;
  animation: scroll 60s linear infinite;
}
@keyframes scroll { from { transform: translateX(0); } to { transform: translateX(-50%); } }
.tickerItem { font-size: 10px; color: var(--text-secondary); margin-right: 16px; text-decoration: none; }
.tickerItem:hover { color: var(--accent-cyan); }
.tickerSep { color: var(--text-dim); }
```

**Step 4: Run tests — expect PASS**

```bash
cd sentinel/frontend && npm test
```

**Step 5: Commit**

```bash
git add sentinel/frontend/src/components/ConflictFeed/
git commit -m "feat: ConflictFeed right sidebar + animated news ticker"
```

---

### Task 14: OnboardingWizard

**Files:**
- Create: `sentinel/frontend/src/components/OnboardingWizard/OnboardingWizard.jsx`
- Create: `sentinel/frontend/src/components/OnboardingWizard/OnboardingWizard.module.css`
- Test: `sentinel/frontend/src/components/OnboardingWizard/OnboardingWizard.test.jsx`

**Step 1: Write the failing test**

```jsx
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, test, expect, vi } from 'vitest';
import OnboardingWizard from './OnboardingWizard.jsx';

describe('OnboardingWizard', () => {
  test('renders welcome step by default', () => {
    render(<OnboardingWizard onComplete={() => {}} />);
    expect(screen.getByText(/SYSTEM INITIALIZATION/i)).toBeInTheDocument();
  });

  test('advances to next step on Next click', () => {
    render(<OnboardingWizard onComplete={() => {}} />);
    fireEvent.click(screen.getByText(/NEXT/i));
    expect(screen.getByText(/aisstream/i)).toBeInTheDocument();
  });

  test('calls onComplete when wizard finishes', () => {
    const handler = vi.fn();
    render(<OnboardingWizard onComplete={handler} />);
    // Click through all steps
    const nextBtns = () => screen.queryAllByText(/NEXT|ENTER SENTINEL/i);
    for (let i = 0; i < 7; i++) {
      const btn = nextBtns()[0];
      if (btn) fireEvent.click(btn);
    }
    expect(handler).toHaveBeenCalled();
  });
});
```

Expected: FAIL

**Step 2: Create `sentinel/frontend/src/components/OnboardingWizard/OnboardingWizard.jsx`**

```jsx
import { useState } from 'react';
import styles from './OnboardingWizard.module.css';

const STEPS = [
  {
    id: 'welcome',
    title: 'SYSTEM INITIALIZATION',
    subtitle: 'SENTINEL // GLOBAL AWARENESS SYSTEM',
    description: 'SENTINEL aggregates 34 free intelligence feeds to provide real-time awareness of naval assets, military aircraft, and global conflict zones.',
    features: ['Naval AIS tracking', 'Military ADS-B aircraft', 'Conflict events (ACLED)', 'NASA thermal anomalies', 'Live news feed'],
    key: null
  },
  {
    id: 'aisstream',
    title: 'NAVAL TRACKING',
    subtitle: 'CONFIGURE // AISSTREAM.IO',
    description: 'AIS stream provides real-time vessel positions via WebSocket. Free registration required.',
    unlocks: 'Unlocks: Live naval vessel tracking on globe',
    registerUrl: 'https://aisstream.io',
    key: 'aisstream',
    placeholder: 'Paste aisstream.io API key...'
  },
  {
    id: 'acled',
    title: 'CONFLICT INTELLIGENCE',
    subtitle: 'CONFIGURE // ACLED',
    description: 'ACLED provides precise coordinates for conflict events worldwide. Free registration required.',
    unlocks: 'Unlocks: Conflict event markers + fatality data',
    registerUrl: 'https://acleddata.com/register',
    key: 'acled',
    placeholder: 'Paste ACLED API key...',
    extraKey: 'acled_email',
    extraPlaceholder: 'ACLED registered email...'
  },
  {
    id: 'guardian',
    title: 'NEWS FEED',
    subtitle: 'CONFIGURE // THE GUARDIAN',
    description: 'The Guardian API provides quality conflict journalism. Free registration required.',
    unlocks: 'Unlocks: Enhanced news ticker with The Guardian',
    registerUrl: 'https://bonobo.capi.guim.co.uk/register/developer',
    key: 'guardian',
    placeholder: 'Paste Guardian API key...'
  },
  {
    id: 'gnews',
    title: 'NEWS FEED',
    subtitle: 'CONFIGURE // GNEWS + NEWSAPI',
    description: 'GNews and NewsAPI provide broad news coverage. Free tier: 100 requests/day each.',
    unlocks: 'Unlocks: Broader news ticker coverage',
    registerUrl: 'https://gnews.io',
    key: 'gnews',
    placeholder: 'Paste GNews API key...',
    extraKey: 'newsapi',
    extraPlaceholder: 'Paste NewsAPI key (newsapi.org)...'
  },
  {
    id: 'optional',
    title: 'OPTIONAL FEEDS',
    subtitle: 'CONFIGURE // EXTENDED INTELLIGENCE',
    description: 'These feeds enhance coverage but are not required. All free tier.',
    unlocks: 'Unlocks: Extended vessel, aircraft, and satellite data',
    registerUrl: null,
    key: 'aviationstack',
    placeholder: 'AviationStack API key (aviationstack.com)...',
    extraKey: 'n2yo',
    extraPlaceholder: 'N2YO API key for satellite tracking (n2yo.com)...'
  },
  {
    id: 'complete',
    title: 'INITIALIZATION COMPLETE',
    subtitle: 'SENTINEL // ONLINE',
    description: 'System is ready. Features without keys will show as locked — you can configure them anytime via the ⚙ settings button.',
    key: null
  }
];

export default function OnboardingWizard({ onComplete }) {
  const [step, setStep] = useState(0);
  const [keys, setKeys] = useState({});
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const current = STEPS[step];
  const progress = Math.round((step / (STEPS.length - 1)) * 100);

  function setKey(field, value) {
    setKeys(prev => ({ ...prev, [field]: value }));
    setTestResult(null);
  }

  async function testConnection() {
    if (!current.key || !keys[current.key]) return;
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/config/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service: current.id, key: keys[current.key] })
      });
      const data = await res.json();
      setTestResult(data.ok ? 'CONNECTED' : 'FAILED');
    } catch {
      setTestResult('FAILED');
    }
    setTesting(false);
  }

  async function next() {
    // Save any keys for this step
    const stepKeys = {};
    if (current.key && keys[current.key]) stepKeys[current.key] = keys[current.key];
    if (current.extraKey && keys[current.extraKey]) stepKeys[current.extraKey] = keys[current.extraKey];

    if (Object.keys(stepKeys).length > 0) {
      await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keys: stepKeys })
      }).catch(() => {});
    }

    if (step >= STEPS.length - 1) {
      localStorage.setItem('sentinel_onboarded', '1');
      onComplete();
    } else {
      setStep(s => s + 1);
      setTestResult(null);
    }
  }

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        {/* Progress bar */}
        <div className={styles.progressBar}>
          <div className={styles.progressFill} style={{ width: `${progress}%` }} />
        </div>

        {/* Step counter */}
        <div className={styles.stepCounter}>
          STEP {step + 1} OF {STEPS.length} — {current.subtitle}
        </div>

        {/* Title */}
        <h1 className={styles.title}>{current.title}</h1>

        {/* Description */}
        <p className={styles.description}>{current.description}</p>

        {/* Feature list for welcome */}
        {current.features && (
          <ul className={styles.featureList}>
            {current.features.map(f => (
              <li key={f} className={styles.featureItem}>
                <span className={styles.featureDot}>◈</span> {f}
              </li>
            ))}
          </ul>
        )}

        {/* Key inputs */}
        {current.key && (
          <div className={styles.keySection}>
            {current.unlocks && <div className={styles.unlocks}>{current.unlocks}</div>}
            {current.registerUrl && (
              <a href={current.registerUrl} target="_blank" rel="noopener noreferrer" className={styles.registerLink}>
                Register free → {current.registerUrl}
              </a>
            )}
            <input
              className={styles.keyInput}
              type="password"
              placeholder={current.placeholder}
              value={keys[current.key] || ''}
              onChange={e => setKey(current.key, e.target.value)}
              autoComplete="off"
            />
            {current.extraKey && (
              <input
                className={styles.keyInput}
                type={current.extraKey.includes('email') ? 'email' : 'password'}
                placeholder={current.extraPlaceholder}
                value={keys[current.extraKey] || ''}
                onChange={e => setKey(current.extraKey, e.target.value)}
                autoComplete="off"
              />
            )}
            <div className={styles.testRow}>
              <button
                className={styles.testBtn}
                onClick={testConnection}
                disabled={testing || !keys[current.key]}
              >
                {testing ? 'TESTING...' : 'TEST CONNECTION'}
              </button>
              {testResult && (
                <span className={`${styles.testResult} ${testResult === 'CONNECTED' ? styles.success : styles.failure}`}>
                  {testResult}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className={styles.actions}>
          {current.key && step < STEPS.length - 1 && (
            <button className={styles.skipBtn} onClick={next}>SKIP FOR NOW</button>
          )}
          <button className={styles.nextBtn} onClick={next}>
            {step >= STEPS.length - 1 ? 'ENTER SENTINEL' : 'NEXT'}
          </button>
        </div>
      </div>
    </div>
  );
}
```

**Step 3: Create `sentinel/frontend/src/components/OnboardingWizard/OnboardingWizard.module.css`**

```css
.overlay {
  position: fixed; inset: 0; z-index: 1000;
  background: rgba(5, 8, 15, 0.95);
  display: flex; align-items: center; justify-content: center;
  backdrop-filter: blur(4px);
}
.modal {
  width: 560px; max-width: 95vw;
  background: var(--bg-panel);
  border: 1px solid var(--border-cyan-bright);
  border-radius: 4px; padding: 32px;
  box-shadow: 0 0 40px #00d4ff18;
}
.progressBar {
  height: 2px; background: var(--text-dim);
  border-radius: 1px; margin-bottom: 20px;
}
.progressFill {
  height: 100%; background: var(--accent-cyan);
  box-shadow: var(--glow-cyan);
  transition: width 0.4s ease;
}
.stepCounter {
  font-family: var(--font-header); font-size: 9px;
  color: var(--text-secondary); letter-spacing: 3px;
  margin-bottom: 12px;
}
.title {
  font-family: var(--font-header); font-size: 22px;
  color: var(--accent-cyan); letter-spacing: 4px;
  text-shadow: var(--glow-cyan); margin-bottom: 16px;
}
.description { font-size: 13px; color: var(--text-secondary); line-height: 1.6; margin-bottom: 16px; }

.featureList { list-style: none; margin-bottom: 24px; }
.featureItem { font-size: 12px; color: var(--text-primary); padding: 4px 0; }
.featureDot { color: var(--accent-cyan); margin-right: 8px; }

.keySection { margin-bottom: 24px; }
.unlocks { font-size: 11px; color: var(--accent-naval); margin-bottom: 8px; letter-spacing: 1px; }
.registerLink {
  display: block; font-size: 11px; color: var(--accent-cyan);
  text-decoration: none; margin-bottom: 12px; letter-spacing: 1px;
}
.registerLink:hover { text-decoration: underline; }
.keyInput {
  width: 100%; padding: 10px 12px; margin-bottom: 8px;
  background: var(--bg-primary); border: 1px solid var(--border-cyan);
  color: var(--text-primary); font-family: var(--font-data); font-size: 12px;
  border-radius: 3px; outline: none;
}
.keyInput:focus { border-color: var(--accent-cyan); box-shadow: var(--glow-cyan); }
.testRow { display: flex; align-items: center; gap: 12px; }
.testBtn {
  font-family: var(--font-header); font-size: 10px; letter-spacing: 2px;
  padding: 6px 14px; background: none;
  border: 1px solid var(--border-cyan-bright); color: var(--accent-cyan);
  cursor: pointer; border-radius: 3px;
}
.testBtn:disabled { opacity: 0.4; cursor: not-allowed; }
.testBtn:not(:disabled):hover { background: var(--border-cyan); }
.testResult { font-size: 11px; letter-spacing: 2px; font-family: var(--font-header); }
.success { color: var(--accent-naval); }
.failure { color: var(--accent-conflict); }

.actions { display: flex; justify-content: flex-end; gap: 12px; }
.skipBtn {
  font-family: var(--font-header); font-size: 10px; letter-spacing: 2px;
  padding: 10px 20px; background: none;
  border: 1px solid var(--text-dim); color: var(--text-secondary);
  cursor: pointer; border-radius: 3px;
}
.skipBtn:hover { border-color: var(--text-secondary); color: var(--text-primary); }
.nextBtn {
  font-family: var(--font-header); font-size: 10px; letter-spacing: 2px;
  padding: 10px 28px;
  background: var(--accent-cyan); color: #050a12;
  border: none; cursor: pointer; border-radius: 3px; font-weight: 700;
  box-shadow: var(--glow-cyan);
}
.nextBtn:hover { opacity: 0.9; }
```

**Step 4: Run tests — expect PASS**

```bash
cd sentinel/frontend && npm test
```

**Step 5: Commit**

```bash
git add sentinel/frontend/src/components/OnboardingWizard/
git commit -m "feat: onboarding wizard with API key configuration steps"
```

---

### Task 15: Wire everything together in App.jsx + WebSocket hook

**Files:**
- Create: `sentinel/frontend/src/hooks/useWebSocket.js`
- Create: `sentinel/frontend/src/hooks/useAssets.js`
- Modify: `sentinel/frontend/src/App.jsx`
- Test: `sentinel/frontend/src/hooks/useWebSocket.test.js`

**Step 1: Write the failing test**

```js
// sentinel/frontend/src/hooks/useWebSocket.test.js
import { describe, test, expect, vi } from 'vitest';
import { parseWsMessage } from '../hooks/useWebSocket.js';

test('parseWsMessage returns null for invalid JSON', () => {
  expect(parseWsMessage('not json')).toBeNull();
});

test('parseWsMessage returns parsed object for valid JSON', () => {
  const msg = JSON.stringify({ type: 'update', aircraft: [], vessels: [] });
  expect(parseWsMessage(msg)).toMatchObject({ type: 'update' });
});
```

Expected: FAIL

**Step 2: Create `sentinel/frontend/src/hooks/useWebSocket.js`**

```js
import { useEffect, useRef, useCallback } from 'react';

export function parseWsMessage(data) {
  try { return JSON.parse(data); } catch { return null; }
}

export function useWebSocket(url, onMessage) {
  const wsRef = useRef(null);
  const reconnectRef = useRef(null);
  const delayRef = useRef(1000);

  const connect = useCallback(() => {
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('[ws] Connected');
      delayRef.current = 1000; // reset backoff
    };

    ws.onmessage = (e) => {
      const msg = parseWsMessage(e.data);
      if (msg) onMessage(msg);
    };

    ws.onclose = () => {
      console.log(`[ws] Closed — reconnecting in ${delayRef.current}ms`);
      reconnectRef.current = setTimeout(() => {
        delayRef.current = Math.min(delayRef.current * 2, 30000);
        connect();
      }, delayRef.current);
    };
  }, [url, onMessage]);

  useEffect(() => {
    connect();
    return () => {
      clearTimeout(reconnectRef.current);
      wsRef.current?.close();
    };
  }, [connect]);
}
```

**Step 3: Create `sentinel/frontend/src/hooks/useAssets.js`**

```js
import { useState, useEffect, useCallback } from 'react';
import { useWebSocket } from './useWebSocket.js';

export function useAssets() {
  const [aircraft, setAircraft] = useState([]);
  const [vessels, setVessels] = useState([]);
  const [carriers, setCarriers] = useState([]);
  const [conflicts, setConflicts] = useState([]);
  const [firms, setFirms] = useState([]);
  const [news, setNews] = useState([]);
  const [sources, setSources] = useState({});

  // Fetch static/slow data on mount
  useEffect(() => {
    fetch('/api/carriers').then(r => r.json()).then(d => setCarriers(d.carriers || [])).catch(() => {});
    fetch('/api/conflicts').then(r => r.json()).then(d => {
      const all = d.events || [];
      setConflicts(all.filter(e => e.type === 'conflict'));
      setFirms(all.filter(e => e.type === 'firms'));
    }).catch(() => {});
    fetch('/api/news').then(r => r.json()).then(d => setNews(d.articles || [])).catch(() => {});
    fetch('/api/config/status').then(r => r.json()).then(setSources).catch(() => {});
  }, []);

  // WebSocket for live aircraft + vessel updates
  const handleWsMessage = useCallback((msg) => {
    if (msg.type === 'update') {
      if (msg.aircraft) setAircraft(msg.aircraft);
      if (msg.vessels) setVessels(msg.vessels);
    }
  }, []);

  const wsUrl = `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws`;
  useWebSocket(wsUrl, handleWsMessage);

  return { aircraft, vessels, carriers, conflicts, firms, news, sources };
}
```

**Step 4: Rewrite `sentinel/frontend/src/App.jsx`**

```jsx
import { useState, useEffect } from 'react';
import './styles/theme.css';
import styles from './styles/App.module.css';
import TopBar from './components/TopBar/TopBar.jsx';
import Globe from './components/Globe/Globe.jsx';
import AssetsPanel from './components/AssetsPanel/AssetsPanel.jsx';
import ConflictFeed from './components/ConflictFeed/ConflictFeed.jsx';
import OnboardingWizard from './components/OnboardingWizard/OnboardingWizard.jsx';
import { useAssets } from './hooks/useAssets.js';

export default function App() {
  const [onboarded, setOnboarded] = useState(
    () => Boolean(localStorage.getItem('sentinel_onboarded'))
  );
  const [selected, setSelected] = useState(null);
  const [showSettings, setShowSettings] = useState(false);

  const { aircraft, vessels, carriers, conflicts, firms, news, sources } = useAssets();

  if (!onboarded) {
    return <OnboardingWizard onComplete={() => setOnboarded(true)} />;
  }

  return (
    <div className={styles.app}>
      <TopBar sources={sources} onSettingsClick={() => setShowSettings(true)} />
      <div className={styles.body}>
        <AssetsPanel
          aircraft={aircraft} vessels={vessels} carriers={carriers}
          selected={selected} onSelect={setSelected}
        />
        <main className={styles.globe}>
          <Globe
            aircraft={aircraft} vessels={vessels} carriers={carriers}
            conflicts={conflicts} firms={firms}
            onAssetClick={setSelected}
          />
        </main>
        <ConflictFeed events={conflicts} news={news} />
      </div>
    </div>
  );
}
```

**Step 5: Run all frontend tests — expect PASS**

```bash
cd sentinel/frontend && npm test
```

**Step 6: Start dev server and verify full app works**

```bash
cd sentinel/frontend && npm run dev
# Also start backend in another terminal:
cd sentinel/backend && npm run dev
```

Navigate to `http://localhost:5173` — onboarding wizard appears, step through it, land on full dashboard with globe.

**Step 7: Commit**

```bash
git add sentinel/frontend/src/
git commit -m "feat: wire all components together — full dashboard with WebSocket + onboarding"
```

---

## Phase 4 — Docker Deployment

### Task 16: Frontend Dockerfile + nginx config

**Files:**
- Create: `sentinel/frontend/Dockerfile`
- Create: `sentinel/frontend/nginx.conf`

**Step 1: Create `sentinel/frontend/nginx.conf`**

```nginx
server {
  listen 80;
  root /usr/share/nginx/html;
  index index.html;

  # Proxy API to backend
  location /api/ {
    proxy_pass http://backend:3001;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
  }

  # Proxy WebSocket to backend
  location /ws {
    proxy_pass http://backend:3001;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
  }

  # SPA fallback — all routes serve index.html
  location / {
    try_files $uri $uri/ /index.html;
  }
}
```

**Step 2: Create `sentinel/frontend/Dockerfile`**

```dockerfile
# Build stage
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci
COPY . .
RUN npm run build

# Serve stage
FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

**Step 3: Create `sentinel/backend/Dockerfile`**

```dockerfile
FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev
COPY src/ ./src/
COPY data/ ./data/
# config.json is mounted as a volume — create empty default
RUN echo '{}' > ./config.json
EXPOSE 3001
CMD ["node", "src/server.js"]
```

**Step 4: Commit**

```bash
git add sentinel/frontend/Dockerfile sentinel/frontend/nginx.conf sentinel/backend/Dockerfile
git commit -m "feat: Docker setup for frontend (nginx) and backend"
```

---

### Task 17: Build + run with docker-compose, verify end-to-end

**Step 1: Build and start**

```bash
cd sentinel && docker compose up --build
```
Expected: Both services start. Frontend accessible at `http://localhost:8080`.

**Step 2: Verify proxy works**

```bash
curl http://localhost:8080/api/status
```
Expected: `{"status":"ok","sources":{}}`

**Step 3: Verify WebSocket works**

Open browser devtools → Network → WS → connect to `ws://localhost:8080/ws`. Should see periodic `update` messages.

**Step 4: Verify onboarding wizard appears on first visit**

Open `http://localhost:8080` in incognito — onboarding wizard should display.

**Step 5: Fix any issues, then commit**

```bash
git add sentinel/
git commit -m "fix: docker-compose verified end-to-end"
```

---

### Task 18: Add `package-lock.json` + final cleanup

**Step 1: Generate lock files**

```bash
cd sentinel/frontend && npm install
cd sentinel/backend && npm install
```

**Step 2: Run all tests one final time**

```bash
cd sentinel/frontend && npm test
cd sentinel/backend && npm test
```
Expected: All PASS.

**Step 3: Final commit**

```bash
git add sentinel/
git commit -m "feat: SENTINEL v1 complete — naval/air tracking, conflict zones, tactical UI, Docker"
```

---

## Portainer Deployment Checklist

After `docker compose up --build` succeeds locally:

1. Copy `sentinel/` to your server (via `git pull` or `scp`)
2. In Portainer → Stacks → Add Stack → paste `docker-compose.yml`
3. Set Cloudflare tunnel target: `localhost:8080`
4. Open app in browser → complete onboarding wizard to add API keys
5. Keys saved to `sentinel/backend/config.json` on server (persist via Docker volume)

---

## Data Source Registration Links

| Service | URL |
|---|---|
| aisstream.io | https://aisstream.io |
| ACLED | https://acleddata.com/register |
| The Guardian | https://bonobo.capi.guim.co.uk/register/developer |
| GNews | https://gnews.io |
| NewsAPI | https://newsapi.org/register |
| AviationStack | https://aviationstack.com/signup/free |
| AirLabs | https://airlabs.co/signup |
| N2YO | https://www.n2yo.com/login/register |
| Space-track.org | https://www.space-track.org/auth/createAccount |
| VesselFinder | https://www.vesselfinder.com/api |
