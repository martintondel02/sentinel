import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { dirname } from 'path';

// Use /app/config/config.json in Docker (volume), fallback to local config.json
const DEFAULT_PATH = existsSync('/app/config')
  ? '/app/config/config.json'
  : new URL('../../config.json', import.meta.url).pathname;

export function getConfig(path = DEFAULT_PATH) {
  if (!existsSync(path)) return {};
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return {};
  }
}

export function saveConfig(updates, path = DEFAULT_PATH) {
  const dir = dirname(path);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const current = getConfig(path);
  const merged = { ...current, ...updates };
  writeFileSync(path, JSON.stringify(merged, null, 2));
}

export function getConfigStatus(path = DEFAULT_PATH) {
  const cfg = getConfig(path);
  return Object.fromEntries(
    Object.entries(cfg).map(([k, v]) => [k, Boolean(v)])
  );
}
