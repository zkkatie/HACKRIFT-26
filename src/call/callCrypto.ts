// Extra protection on top of WebRTC's built-in encryption.
// - Audio and the direct (P2P) data channel are always encrypted by WebRTC itself (DTLS-SRTP).
// - What that alone does NOT cover: the call server passes each side's encryption fingerprint along, so a
//   dishonest server could swap them and sit in the middle. The SAFETY CODE closes that gap: both devices
//   turn the two fingerprints into the same 6 emoji. If both people see the same emoji, nobody is in the middle.
// - The server gets a slow one-way hash of the room code, not the code itself.
// - If the direct connection fails and expressions go through the server ("relay"), they are sealed with
//   AES-GCM using a key derived from the room code. Anyone who knows the room code could read those, so
//   keep it between the two of you. (Friend calls pass the room name through the server when ringing.)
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
  // Slow on purpose (PBKDF2, 100k rounds): short room codes can't be cheaply guessed back from this.
  const base = await s.importKey('raw', enc.encode(room), 'PBKDF2', false, ['deriveBits']);
  const h = new Uint8Array(await s.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('mirrorpet-room-v2'), iterations: 100_000 }, base, 128));
  return 'h' + [...h].map(x => x.toString(16).padStart(2, '0')).join('');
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
  /** 6 emoji both people can compare to rule out anyone in the middle. Undefined until connected directly. */
  safetyCode?: string;
  /** WebRTC transport: audio + direct data channel. */
  media: { encrypted: boolean; protocol?: string; cipher?: string; route?: 'direct' | 'relay' };
  /** Expressions through the server when P2P fails. */
  relay: 'aes-gcm' | 'plain';
  /** Link to the call server. */
  signalling: 'tls' | 'local' | 'plain';
}

export async function mediaSecurity(pc: RTCPeerConnection | null): Promise<CallSecurity['media']> {
  if (!pc) return { encrypted: false };
  const stats = await pc.getStats();
  let out: CallSecurity['media'] = { encrypted: false };
  // Which path the call actually took: straight between devices, or bounced through a TURN relay.
  let pairId: string | undefined;
  stats.forEach((r: any) => { if (r.type === 'transport' && r.selectedCandidatePairId) pairId = r.selectedCandidatePairId; });
  const pair: any = pairId ? stats.get(pairId) : undefined;
  const viaRelay = pair && [pair.localCandidateId, pair.remoteCandidateId].some(id => (stats.get(id) as any)?.candidateType === 'relay');
  stats.forEach((r: any) => {
    if (r.type === 'transport' && r.dtlsState === 'connected') {
      const v = ({ FEFF: '1.0', FEFD: '1.2', FEFC: '1.3' } as Record<string, string>)[String(r.tlsVersion).toUpperCase()];
      out = { encrypted: true, protocol: v ? `DTLS ${v}` : 'DTLS', cipher: r.srtpCipher || r.dtlsCipher, route: pair ? (viaRelay ? 'relay' : 'direct') : undefined };
    }
  });
  return out;
}

export const signallingSecurity = (): CallSecurity['signalling'] =>
  location.protocol === 'https:' ? 'tls' : /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) ? 'local' : 'plain';

// 64 easy-to-say emoji. 6 of them = 36 bits: a middleman would need billions of tries to fake a match live.
const SAFETY_EMOJI = [...'🐶🐱🐭🐹🐰🦊🐻🐼🐨🐯🦁🐮🐷🐸🐵🐔🐧🐦🐤🦆🦉🐴🦄🐝🐛🦋🐌🐞🐢🐍🐙🦀🐠🐬🐳🦈🌵🌲🌻🌹🍄🌙⭐🔥🌈⛄🍎🍌🍉🍇🍓🍒🍍🥕🌽🍩🍪🎂🍕⚽🎈🎁🔑🚲'];

/** The DTLS fingerprint from a session description (the thing a middleman would have to swap). */
export const fingerprintOf = (sdp: string | undefined) => sdp?.match(/a=fingerprint:\S+ ([0-9A-Fa-f:]+)/)?.[1]?.toUpperCase();

/**
 * Same 6 emoji on both devices when they are really talking to each other. Sorting makes it the same on
 * both sides; if a server swapped fingerprints, each side would hash a different pair and see different emoji.
 */
export async function safetyCode(localSdp: string | undefined, remoteSdp: string | undefined): Promise<string | undefined> {
  const a = fingerprintOf(localSdp), b = fingerprintOf(remoteSdp), s = subtle();
  if (!a || !b || !s) return undefined;
  const h = new Uint8Array(await s.digest('SHA-256', enc.encode(`mirrorpet-safety-v1|${[a, b].sort().join('|')}`)));
  let bits = 0n;
  for (const x of h.slice(0, 5)) bits = (bits << 8n) | BigInt(x);
  const out: string[] = [];
  for (let i = 0; i < 6; i++) out.push(SAFETY_EMOJI[Number((bits >> BigInt(34 - i * 6)) & 63n)]);
  return out.join(' ');
}

/** Room codes from the secure random generator (not Math.random). */
export function randomInt(max: number): number {
  const x = new Uint32Array(1);
  crypto.getRandomValues(x);
  return x[0] % max;
}
