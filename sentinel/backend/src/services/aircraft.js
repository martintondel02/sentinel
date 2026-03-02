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
  { min: 0x3c0000, max: 0x3c7fff }, // Germany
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
      alt: s[7] ? Math.round(s[7] * 3.28084) : 0,
      speed: s[9] ? Math.round(s[9] * 1.94384) : 0,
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

  // Primary: adsb.fi military endpoint
  try {
    const res = await fetch('https://api.adsb.fi/v1/mil');
    if (res.ok) {
      const data = await res.json();
      aircraft = normalizeAdsbFi(data.ac || []);
    }
  } catch (err) {
    console.warn('[aircraft] adsb.fi failed:', err.message);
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

  // Last resort: OpenSky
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
