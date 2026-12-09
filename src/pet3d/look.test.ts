import { describe, expect, it } from 'vitest';
import { PRESETS, sanitizeLook } from './avatarConfig';
import { boost, exaggerate } from './exaggerate';
import { NEUTRAL_FRAME } from '../contracts';
import { buildAvatar } from './avatar';
import { buildDuck } from './duck';
import { animate } from './rig';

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

  it('keeps a quiet nonrounded syllable readable on the avatar and duck', () => {
    const avatar = buildAvatar({ ...PRESETS[0], stripes: false });
    const duck = buildDuck();
    const target = (_current: number, value: number) => value;
    const speech = exaggerate({ ...NEUTRAL_FRAME, faceFound: true, smile: 0.34, mouthOpen: 0.065, mouthWide: 0.35 });
    const mouth = avatar.head.getObjectByName('speech-mouth')!;
    const beak = duck.head.getObjectByName('lower-beak')!;
    avatar.update(speech, target);
    duck.update(speech, target);
    expect(mouth.visible).toBe(true);
    expect(mouth.scale.x).toBeGreaterThan(mouth.scale.y);
    expect(beak.rotation.x).toBeGreaterThan(0.1);
    avatar.update(exaggerate({ ...NEUTRAL_FRAME, mouthPucker: 0.7 }), target);
    duck.update(NEUTRAL_FRAME, target);
    expect(mouth.visible).toBe(false);
    expect(beak.rotation.x).toBe(0);
  });
});

describe('avatar motion', () => {
  const neutral = { ...NEUTRAL_FRAME, faceFound: true };

  it('shows the thumb on the tracked side and the fingers for a one-handed peace sign', () => {
    const avatar = buildAvatar({ ...PRESETS[0], stripes: false });
    animate(avatar, { ...neutral, gesture: 'Thumb_Up', gestureSide: 'l', arms: { l: [-0.5, -2] } }, false, 1, 1);
    expect(avatar.thumbL?.visible).toBe(true);
    expect(avatar.thumbR?.visible).toBe(false);
    expect(avatar.elbowL?.rotation.z).toBeCloseTo(-1.5);
    animate(avatar, { ...neutral, gesture: 'Victory', gestureSide: 'l' }, false, 2, 1);
    expect(avatar.fingersL?.map(f => f.visible)).toEqual([true, true, false, false]);
    expect(Math.abs(avatar.armR.rotation.z)).toBeLessThan(0.5);
  });

  it('keeps a raised palm still and gives a detected wave follow-through', () => {
    const duck = buildDuck();
    const palm = { ...neutral, gesture: 'Open_Palm' as const, gestureSide: 'l' as const, waving: false };
    animate(duck, palm, false, 1, 1);
    animate(duck, palm, false, 2, 1);
    expect(duck.wingTipL?.rotation.z).toBeCloseTo(0);
    animate(duck, { ...palm, waving: true }, false, 3, 1);
    expect(Math.abs(duck.wingTipL?.rotation.z ?? 0)).toBeGreaterThan(0.02);
  });

  it('keeps head motion and winks when the camera can still see someone looking away', () => {
    const duck = buildDuck();
    animate(duck, { ...neutral, lookingAway: true, headYaw: 0.4, blinkL: 1 }, true, 1, 1);
    expect(duck.head.rotation.y).toBeCloseTo(0.4);
    expect(duck.eyeL.lid?.visible).toBe(true);
    expect(duck.eyeR.lid?.visible).toBe(false);
  });

  it('nods off when dozing: both eyes shut and head drooped forward', () => {
    const duck = buildDuck();
    animate(duck, { ...neutral, faceFound: false }, true, 1, 1, true);
    expect(duck.eyeL.lid?.visible).toBe(true);
    expect(duck.eyeR.lid?.visible).toBe(true);
    expect(duck.head.rotation.x).toBeGreaterThan(0.3); // -pitch: drooped forward
  });
});

import { SmileTrigger } from './exaggerate';
describe('SmileTrigger', () => {
  it('fires once per smile, ignores flicker, respects cooldown', () => {
    const tr = new SmileTrigger();
    expect(tr.update(0.9, 0)).toBe(false);      // must hold briefly
    expect(tr.update(0.9, 200)).toBe(true);     // fires
    expect(tr.update(0.9, 400)).toBe(false);    // still smiling: no repeat
    expect(tr.update(0.5, 500)).toBe(false);    // dips, but not below OFF
    expect(tr.update(0.9, 600)).toBe(false);    // so no new smile
    tr.update(0.1, 700);                        // smile ended
    tr.update(0.9, 800); expect(tr.update(0.9, 1000)).toBe(false); // too soon (cooldown)
    tr.update(0.1, 1100);
    tr.update(0.9, 2500); expect(tr.update(0.9, 2700)).toBe(true);  // later smile fires
  });
});

import { sharpenEyes } from './exaggerate';
describe('sharpenEyes', () => {
  it('winks close one eye fully and open the other', () => {
    expect(sharpenEyes(0.7, 0.35)).toEqual({ blinkL: 1, blinkR: 0 });
    const r = sharpenEyes(0.3, 0.75);
    expect(r.blinkR).toBe(1); expect(r.blinkL).toBe(0);
  });
  it('blinks close both, rest stays open', () => {
    expect(sharpenEyes(0.8, 0.7)).toEqual({ blinkL: 1, blinkR: 1 });
    expect(sharpenEyes(0.05, 0.08)).toEqual({ blinkL: 0, blinkR: 0 });
  });
});
