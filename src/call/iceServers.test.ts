import { describe, expect, it } from 'vitest';
import { cleanIceServers, hasTurn } from './iceServers';

describe('ICE server list from /api/turn', () => {
  it('keeps STUN and TURN entries with logins, drops port 53 and junk', () => {
    const out = cleanIceServers({ iceServers: [
      { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.cloudflare.com:53'] },
      { urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turns:turn.cloudflare.com:443?transport=tcp', 'javascript:alert(1)'], username: 'u', credential: 'c' },
      { urls: 'turn:no-login.example:3478' },
      'nonsense',
    ] })!;
    expect(out).toHaveLength(2);
    expect(out[0].urls).toEqual(['stun:stun.cloudflare.com:3478']);
    expect(out[1].urls).toEqual(['turn:turn.cloudflare.com:3478?transport=udp', 'turns:turn.cloudflare.com:443?transport=tcp']);
    expect(hasTurn(out)).toBe(true);
  });
  it('returns null for anything unusable, so the app falls back to direct-only', () => {
    expect(cleanIceServers(null)).toBeNull();
    expect(cleanIceServers({ error: 'not-configured' })).toBeNull();
    expect(cleanIceServers({ iceServers: [{ urls: 'turn:x.example:3478' }] })).toBeNull();
  });
});
