import { Router } from 'express';
import { getConfig, saveConfig, getConfigStatus } from '../config.js';
import { fetchAircraft } from '../services/aircraft.js';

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
    return res.status(400).json({ error: 'Missing or invalid "keys" object' });
  }
  saveConfig(keys);
  res.json({ saved: true });
});

apiRouter.get('/aircraft', async (req, res) => {
  try {
    const data = await fetchAircraft();
    res.json({ count: data.length, aircraft: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
