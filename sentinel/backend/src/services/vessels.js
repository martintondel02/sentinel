import NodeCache from 'node-cache';
import { getConfig } from '../config.js';

const cache = new NodeCache({ stdTTL: 60 });
const vesselStore = new Map();

// Military ship types per AIS spec (35 = Military ops, 36 = Sailing military)
const MILITARY_SHIP_TYPES = [35, 36];

export function isWarship(shipType) {
  return MILITARY_SHIP_TYPES.includes(shipType);
}

export function normalizeAisMessage(msg) {
  const report = msg.Message?.PositionReport || msg.Message?.ShipStaticData || {};
  const meta = msg.MetaData || {};
  return {
    id: String(report.UserID || meta.MMSI),
    name: (meta.ShipName || '').trim(),
    lat: report.Latitude ?? meta.latitude,
    lon: report.Longitude ?? meta.longitude,
    speed: report.Sog ?? 0,
    heading: report.TrueHeading ?? report.Cog ?? 0,
    navStatus: report.NavigationalStatus ?? null,
    type: 'vessel',
    source: 'aisstream',
    updatedAt: Date.now()
  };
}

let wsConnection = null;

export async function startAisStream() {
  const config = getConfig();
  const apiKey = config.AISSTREAM_API_KEY;
  if (!apiKey) {
    console.warn('[vessels] No AISSTREAM_API_KEY configured, skipping AIS stream');
    return;
  }

  const { WebSocket } = await import('ws');

  const ws = new WebSocket('wss://stream.aisstream.io/v0/stream');
  wsConnection = ws;

  ws.on('open', () => {
    console.log('[vessels] AIS stream connected');
    ws.send(JSON.stringify({
      APIKey: apiKey,
      BoundingBoxes: [[[-90, -180], [90, 180]]],
      FilterMessageTypes: ['PositionReport']
    }));
  });

  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString());
      const vessel = normalizeAisMessage(msg);
      if (vessel.lat != null && vessel.lon != null) {
        vesselStore.set(vessel.id, vessel);
      }
    } catch (err) {
      console.warn('[vessels] Failed to parse AIS message:', err.message);
    }
  });

  ws.on('close', () => {
    console.log('[vessels] AIS stream closed, reconnecting in 5s…');
    wsConnection = null;
    setTimeout(() => startAisStream(), 5000);
  });

  ws.on('error', (err) => {
    console.warn('[vessels] AIS stream error:', err.message);
  });
}

async function fetchMarineCadastre() {
  try {
    const res = await fetch(
      'https://services.marinecadastre.gov/arcgis/rest/services/MarineCadastre/AIS/MapServer/0/query?where=1%3D1&outFields=*&f=json&resultRecordCount=100'
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.features || []).map(f => ({
      id: String(f.attributes?.MMSI || f.attributes?.OBJECTID),
      name: (f.attributes?.VesselName || '').trim(),
      lat: f.geometry?.y ?? f.attributes?.LAT,
      lon: f.geometry?.x ?? f.attributes?.LON,
      speed: f.attributes?.SOG ?? 0,
      heading: f.attributes?.Heading ?? 0,
      navStatus: f.attributes?.Status ?? null,
      type: 'vessel',
      source: 'marine-cadastre',
      updatedAt: Date.now()
    }));
  } catch (err) {
    console.warn('[vessels] Marine Cadastre fallback failed:', err.message);
    return [];
  }
}

export async function fetchVessels() {
  const cached = cache.get('vessels');
  if (cached) return cached;

  let vessels = Array.from(vesselStore.values());

  // Fallback to Marine Cadastre if store is empty
  if (vessels.length === 0) {
    vessels = await fetchMarineCadastre();
  }

  cache.set('vessels', vessels);
  return vessels;
}
