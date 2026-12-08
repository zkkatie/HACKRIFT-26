// All user data lives on-device in localStorage under one prefix, so "delete everything" is one call.
const PREFIX = 'mirrorpet:';

function ownKeys(): string[] {
  try { return Object.keys(localStorage).filter(k => k.startsWith(PREFIX)); } catch { return []; }
}

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function save<T>(key: string, value: T): void {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* storage unavailable */ }
}

/** Everything we have stored, keyed without the prefix. Powers "what's stored" and "export my data". */
export function readAllData(): Record<string, unknown> {
  const keys = ownKeys().map(k => k.slice(PREFIX.length));
  return Object.fromEntries(keys.map(k => [k, load<unknown>(k, null)]));
}

export function deleteAllData(): void {
  try { ownKeys().forEach(k => localStorage.removeItem(k)); } catch { /* storage unavailable */ }
}
