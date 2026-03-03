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
    frp: parseFloat(raw.frp),
    description: `Thermal anomaly FRP: ${raw.frp} MW`,
    source: 'nasa_firms',
    updatedAt: Date.now()
  };
}

function getToday() { return new Date().toISOString().slice(0, 10); }
function getYesterday() {
  const d = new Date(); d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

async function fetchAcled() {
  const config = getConfig();
  if (!config.acled) return [];
  try {
    const url = `https://api.acleddata.com/acled/read?key=${config.acled}&email=${config.acled_email || ''}&limit=500&event_date=${getYesterday()}&event_date_where=BETWEEN&event_date_end=${getToday()}`;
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
    const url = 'https://api.gdeltproject.org/api/v2/doc/doc?query=conflict+military&mode=artlist&maxrecords=250&format=json';
    const res = await fetch(url);
    const data = await res.json();
    return (data.articles || [])
      .filter(e => e.seendate)
      .slice(0, 100)
      .map((a, i) => normalizeGdeltEvent({
        GLOBALEVENTID: `${Date.now()}_${i}`,
        ActionGeo_Lat: a.sourcelat || '0',
        ActionGeo_Long: a.sourcelong || '0',
        SQLDATE: a.seendate,
        ActionGeo_CountryCode: a.sourcecountry || '',
        SOURCEURL: a.url || '',
        GoldsteinScale: '-3'
      }))
      .filter(e => e.lat !== 0 && e.lon !== 0);
  } catch (err) {
    console.warn('[conflicts] GDELT failed:', err.message);
    return [];
  }
}

async function fetchFirms() {
  try {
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
    }).filter(e => e.lat && e.lon && e.frp > 50);
  } catch (err) {
    console.warn('[conflicts] NASA FIRMS failed:', err.message);
    return [];
  }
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
