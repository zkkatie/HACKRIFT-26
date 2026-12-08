import { describe, expect, it } from 'vitest';
import { PRESETS, sanitizeLook } from './avatarConfig';
import { boost, exaggerate } from './exaggerate';
import { NEUTRAL_FRAME } from '../contracts';

describe('sanitizeLook', () => {
  it('accepts the duck and every preset', () => {
    expect(sanitizeLook({ kind: 'duck' })).toEqual({ kind: 'duck' });
    for (const p of PRESETS) expect(sanitizeLook({ kind: 'avatar', avatar: p })).toEqual({ kind: 'avatar', avatar: p });
  });
  it('rejects junk from the other side of a call', () => {
    expect(sanitizeLook(null)).toBeNull();
    expect(sanitizeLook({ kind: 'dragon' })).toBeNull();
    const bad = sanitizeLook({ kind: 'avatar', avatar: { ...PRESETS[0], skin: 'url(evil)', hair: 'mohawk', name: 'x'.repeat(99) } });
    if (bad && bad.kind === 'avatar') {
      expect(bad.avatar.skin).toMatch(/^#[0-9a-f]{6}$/i);
      expect(bad.avatar.hair).not.toBe('mohawk');
      expect(bad.avatar.name.length).toBeLessThanOrEqual(24);
    }
  });
});

describe('exaggerate', () => {
  it('ignores twitches and turns a moderate smile into a big one', () => {
    expect(boost(0.05, 0.08, 0.55)).toBe(0);
    expect(boost(0.35, 0.08, 0.55)).toBeGreaterThan(0.75);
    expect(boost(1, 0.08, 0.55)).toBe(1);
    expect(exaggerate({ ...NEUTRAL_FRAME, smile: 0.4 }).smile).toBeGreaterThan(0.8);
  });
});
