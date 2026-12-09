import { describe, expect, it } from 'vitest';
import { open, relayKey, roomId, seal } from './callCrypto';

describe('call crypto', () => {
  it('hides the room code from the server', async () => {
    const id = await roomId('mango-5917');
    expect(id).not.toContain('mango');
    expect(id).toBe(await roomId('mango-5917'));
    expect(id).not.toBe(await roomId('mango-5918'));
    expect(id.length).toBeLessThanOrEqual(40); // server keeps 40 chars
  });
  it('seals relay messages so only the same room can read them', async () => {
    const k = (await relayKey('mango-5917'))!, other = (await relayKey('mango-5918'))!;
    const msg = { type: 'frame', frame: { smile: 0.5 } };
    const s = await seal(k, msg);
    expect(s.ct).not.toContain('smile');
    expect(await open(k, s)).toEqual(msg);
    expect(await open(other, s)).toBeUndefined();
    expect(await open(k, { ...s, ct: s.ct.slice(0, -4) + 'AAAA' })).toBeUndefined();
  });
});

import { fingerprintOf, randomInt, safetyCode } from './callCrypto';
describe('safety code', () => {
  const sdp = (fp: string) => `v=0\r\na=fingerprint:sha-256 ${fp}\r\n`;
  const A = 'AA:BB:CC:01', B = 'DD:EE:FF:02', EVIL = '66:66:66:66';
  it('reads the DTLS fingerprint', () => { expect(fingerprintOf(sdp('aa:bb'))).toBe('AA:BB'); expect(fingerprintOf('nothing')).toBeUndefined(); });
  it('is the same on both devices (local/remote swapped)', async () => {
    const mine = await safetyCode(sdp(A), sdp(B)), theirs = await safetyCode(sdp(B), sdp(A));
    expect(mine).toBe(theirs);
    expect([...(mine ?? '').replace(/ /g, '')].length).toBe(6);
  });
  it('differs if a middleman swapped a fingerprint', async () => {
    // Each side ends up talking to the middleman, so each hashes a different pair.
    expect(await safetyCode(sdp(A), sdp(EVIL))).not.toBe(await safetyCode(sdp(B), sdp(EVIL)));
  });
});
describe('room hashing and codes', () => {
  it('hashes the same room the same way, and differently from another room', async () => {
    expect(await roomId('mochi-otter-1234-56')).toBe(await roomId('mochi-otter-1234-56'));
    expect(await roomId('mochi-otter-1234-56')).not.toBe(await roomId('mochi-otter-1234-57'));
  });
  it('random ints stay in range', () => {
    for (let i = 0; i < 200; i++) { const n = randomInt(12); expect(n).toBeGreaterThanOrEqual(0); expect(n).toBeLessThan(12); }
  });
});
