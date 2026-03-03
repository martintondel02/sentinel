import { readFileSync } from 'fs';

const DATA_PATH = new URL('../../data/carriers.json', import.meta.url).pathname;

export function getCarriers() {
  try {
    return JSON.parse(readFileSync(DATA_PATH, 'utf8'));
  } catch {
    return [];
  }
}
