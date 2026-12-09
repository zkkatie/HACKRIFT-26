// How two devices find a way to reach each other across the internet.
//
// - STUN (free, always on): each device asks "what's my public address?" so they can try to connect
//   directly. Works for most home wifi.
// - TURN (from our server, when configured): a relay for when a direct path is blocked, which is common on
//   mobile data, school and office networks. The call stays encrypted end to end (DTLS-SRTP): the relay only
//   forwards scrambled packets it cannot read.
//
// TURN logins are short-lived and come from /api/turn (Cloudflare Realtime TURN, or any TURN server set on
// the Node server). If that isn't set up, calls still work wherever a direct path exists.

export const STUN_ONLY: RTCIceServer[] = [
  { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] },
];

let cached: { at: number; servers: RTCIceServer[] } | null = null;
const CACHE_MS = 60 * 60 * 1000; // logins are issued for 24 h; refresh hourly

/** Keep only well-formed entries, so a bad server response can't break the call. */
export function cleanIceServers(x: unknown): RTCIceServer[] | null {
  const list = (x as { iceServers?: unknown })?.iceServers;
  if (!Array.isArray(list)) return null;
  const out: RTCIceServer[] = [];
  for (const s of list.slice(0, 6)) {
    const urls = (Array.isArray(s?.urls) ? s.urls : [s?.urls]).filter(
      (u: unknown): u is string => typeof u === 'string' && /^(stun|turns?):[^\s]{3,200}$/.test(u)
        && !/:53(\?|$)/.test(u), // browsers block port 53; skip those addresses
    ).slice(0, 8);
    if (!urls.length) continue;
    const entry: RTCIceServer = { urls };
    if (typeof s.username === 'string' && typeof s.credential === 'string') { entry.username = s.username; entry.credential = s.credential; }
    else if (urls.some((u: string) => u.startsWith('turn'))) continue; // TURN without a login is useless
    out.push(entry);
  }
  return out.length ? out : null;
}

export const hasTurn = (servers: RTCIceServer[]) =>
  servers.some(s => (Array.isArray(s.urls) ? s.urls : [s.urls]).some(u => u.startsWith('turn')));

/** STUN + TURN if the server offers it; never waits more than ~2.5 s. */
export async function getIceServers(): Promise<RTCIceServer[]> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.servers;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const r = await fetch('/api/turn', { signal: ctrl.signal, cache: 'no-store' });
    clearTimeout(timer);
    if (r.ok) {
      const servers = cleanIceServers(await r.json());
      if (servers) { cached = { at: Date.now(), servers }; return servers; }
    }
  } catch { /* no TURN configured or offline: direct-only */ }
  return STUN_ONLY;
}
