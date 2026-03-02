import { readFileSync, writeFileSync, existsSync } from 'fs';

const DEFAULT_PATH = new URL('../../config.json', import.meta.url).pathname;

export function getConfig(path = DEFAULT_PATH) {
  if (!existsSync(path)) return {};
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return {};
  }
}

export function saveConfig(updates, path = DEFAULT_PATH) {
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
