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

    // Send initial data burst
    sendUpdate(ws);
  });

  // Push updates every 30 seconds
  setInterval(broadcastUpdate, 30000);

  return wss;
}

async function sendUpdate(ws) {
  if (ws.readyState !== 1) return;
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
