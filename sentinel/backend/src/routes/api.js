import { Router } from 'express';
import { getConfig, saveConfig, getConfigStatus } from '../config.js';
import { fetchAircraft } from '../services/aircraft.js';
import { fetchVessels } from '../services/vessels.js';
import { fetchConflicts } from '../services/conflicts.js';
import { fetchNews } from '../services/news.js';
import { getCarriers } from '../services/carriers.js';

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

apiRouter.get('/vessels', async (req, res) => {
  try {
    const data = await fetchVessels();
    res.json({ count: data.length, vessels: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

apiRouter.get('/carriers', (req, res) => {
  res.json({ carriers: getCarriers() });
});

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

apiRouter.get('/news', async (req, res) => {
  try {
    const data = await fetchNews();
    res.json({ count: data.length, articles: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
