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
    { id: 'ae1234', callsign: 'RCH123', country: 'US' },
    { id: 'ab9999', callsign: 'UAL123', country: 'US' },
    { id: 'ae5678', callsign: 'LAGR01', country: 'US' },
  ];
  const result = filterMilitary(assets);
  expect(result.map(a => a.callsign)).toContain('RCH123');
  expect(result.map(a => a.callsign)).toContain('LAGR01');
  expect(result.map(a => a.callsign)).not.toContain('UAL123');
});
