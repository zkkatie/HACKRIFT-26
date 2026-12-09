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
