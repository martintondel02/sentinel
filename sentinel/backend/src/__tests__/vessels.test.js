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

test('isWarship returns true for vessel types 35', () => {
  expect(isWarship(35)).toBe(true);
  expect(isWarship(70)).toBe(false);
});
