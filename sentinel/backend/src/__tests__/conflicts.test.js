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

test('normalizeGdeltEvent maps GDELT data', () => {
  const raw = {
    GLOBALEVENTID: '12345',
    ActionGeo_Lat: '33.5', ActionGeo_Long: '44.2',
    SQLDATE: '20260228',
    ActionGeo_CountryCode: 'IZ',
    SOURCEURL: 'https://example.com',
    GoldsteinScale: '-5.0'
  };
  const result = normalizeGdeltEvent(raw);
  expect(result).toMatchObject({
    id: 'gdelt_12345', lat: 33.5, lon: 44.2,
    type: 'conflict', source: 'gdelt'
  });
});
