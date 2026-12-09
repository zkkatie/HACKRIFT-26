// Extra protection on top of WebRTC's built-in encryption.
// - Audio and the direct (P2P) data channel are always encrypted by WebRTC itself (DTLS-SRTP). Nothing to add.
// - The server never sees your room code: it only gets a one-way hash of it.
// - If the direct connection fails and expressions go through the server ("relay"), they are sealed with
//   AES-GCM using a key derived from the room code, so the server only forwards ciphertext.
// Needs a secure page (https or localhost). On plain http it falls back to the old behaviour.

const enc = new TextEncoder(), dec = new TextDecoder();
const subtle = () => (typeof crypto !== 'undefined' && crypto.subtle ? crypto.subtle : null);
const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b)));
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export const canEncrypt = () => !!subtle();

/** What the server sees instead of the room code. */
export async function roomId(room: string): Promise<string> {
  const s = subtle();
  if (!s) return room;
  const h = new Uint8Array(await s.digest('SHA-256', enc.encode(`mirrorpet-room-v1:${room}`)));
  return 'h' + [...h.slice(0, 16)].map(x => x.toString(16).padStart(2, '0')).join('');
}

export async function relayKey(room: string): Promise<CryptoKey | null> {
  const s = subtle();
  if (!s) return null;
  const base = await s.importKey('raw', enc.encode(room), 'PBKDF2', false, ['deriveKey']);
  return s.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('mirrorpet-relay-v1'), iterations: 100_000 },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export interface Sealed { iv: string; ct: string }

export async function seal(key: CryptoKey, value: unknown): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(value)));
  return { iv: b64(iv), ct: b64(ct) };
}

/** undefined if it was tampered with, or sealed with another key. */
export async function open(key: CryptoKey, sealed: unknown): Promise<unknown> {
  const x = sealed as Sealed;
  if (typeof x?.iv !== 'string' || typeof x?.ct !== 'string' || x.ct.length > 8192) return;
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(x.iv) }, key, unb64(x.ct));
    return JSON.parse(dec.decode(pt));
  } catch { return undefined; }
}

export interface CallSecurity {
  /** WebRTC transport: audio + direct data channel. */
  media: { encrypted: boolean; protocol?: string; cipher?: string };
  /** Expressions through the server when P2P fails. */
  relay: 'aes-gcm' | 'plain';
  /** Link to the call server. */
  signalling: 'tls' | 'local' | 'plain';
}

export async function mediaSecurity(pc: RTCPeerConnection | null): Promise<CallSecurity['media']> {
  if (!pc) return { encrypted: false };
  const stats = await pc.getStats();
  let out: CallSecurity['media'] = { encrypted: false };
  stats.forEach((r: any) => {
    if (r.type === 'transport' && r.dtlsState === 'connected') {
      const v = ({ FEFF: '1.0', FEFD: '1.2', FEFC: '1.3' } as Record<string, string>)[String(r.tlsVersion).toUpperCase()];
      out = { encrypted: true, protocol: v ? `DTLS ${v}` : 'DTLS', cipher: r.srtpCipher || r.dtlsCipher };
    }
  });
  return out;
}

export const signallingSecurity = (): CallSecurity['signalling'] =>
  location.protocol === 'https:' ? 'tls' : /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) ? 'local' : 'plain';
