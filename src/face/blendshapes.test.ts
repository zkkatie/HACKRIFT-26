import { describe, expect, it } from 'vitest';
import { NEUTRAL_FRAME, type ExpressionFrame } from '../contracts';
import {
  AWAY_AFTER_MS, BACK_AFTER_MS, INITIAL_AWAY, NO_CALIBRATION,
  applyCalibration, computeCalibration, ExpressionFilter, headAngles, isLookingAway, lookDirection, OneEuro, steadyAway, toFrame,
} from './blendshapes';
import { DEFAULT_TUNING } from './tuning';

/** Column-major 4x4 for R = Rz(roll) * Ry(yaw) * Rx(pitch), the convention headAngles() inverts. */
function matrix(yaw: number, pitch: number, roll: number): number[] {
  const [cy, sy, cp, sp, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  const r = [
    [cr * cy, cr * sy * sp - sr * cp, cr * sy * cp + sr * sp],
    [sr * cy, sr * sy * sp + cr * cp, sr * sy * cp - cr * sp],
    [-sy, cy * sp, cy * cp],
  ];
  return [r[0][0], r[1][0], r[2][0], 0, r[0][1], r[1][1], r[2][1], 0, r[0][2], r[1][2], r[2][2], 0, 0, 0, 0, 1];
}

const frame = (p: Partial<ExpressionFrame>): ExpressionFrame => ({ ...NEUTRAL_FRAME, faceFound: true, ...p });

describe('headAngles', () => {
  it('is zero with no matrix', () => {
    expect(headAngles(undefined)).toEqual({ yaw: 0, pitch: 0, roll: 0 });
  });

  it('recovers yaw, pitch and roll from a rotation matrix', () => {
    const raw = { ...DEFAULT_TUNING, signYaw: 1, signPitch: 1, signRoll: 1 };
    const a = headAngles(matrix(0.3, -0.2, 0.1), raw);
    expect(a.yaw).toBeCloseTo(0.3, 5);
    expect(a.pitch).toBeCloseTo(-0.2, 5);
    expect(a.roll).toBeCloseTo(0.1, 5);
  });
});

describe('toFrame', () => {
  it('averages both sides of the smile and frown', () => {
    const f = toFrame({ mouthSmileLeft: 0.8, mouthSmileRight: 0.6, browDownLeft: 0.2, browDownRight: 0.4 }, undefined, 0);
    expect(f.smile).toBeCloseTo(0.7);
    expect(f.browDown).toBeCloseTo(0.3);
  });

  it('reads looking to their right as positive gaze x', () => {
    const f = toFrame({ eyeLookOutRight: 0.8, eyeLookInLeft: 0.8 }, undefined, 0);
    expect(f.gazeX).toBeCloseTo(0.8);
    expect(f.lookingAway).toBe(true);
  });

  it('flags a big head turn as looking away, a small one as not', () => {
    expect(toFrame({}, matrix(0.6, 0, 0), 0).lookingAway).toBe(true);
    expect(toFrame({}, matrix(0.1, 0, 0), 0).lookingAway).toBe(false);
  });
});

describe('speech landmarks', () => {
  const landmarks = (gap: number, width: number, aspect = 1.5, scale = 1) => {
    const points: { x: number; y: number }[] = [];
    points[33] = { x: 0.3, y: 0.35 };
    points[263] = { x: 0.3 + 0.3 * scale / aspect, y: 0.35 };
    points[13] = { x: 0.4, y: 0.55 };
    points[14] = { x: 0.4, y: 0.55 + gap * 0.3 * scale };
    points[78] = { x: 0.35, y: 0.55 };
    points[308] = { x: 0.35 + width * 0.3 * scale / aspect, y: 0.55 };
    return points;
  };

  it('picks up quiet speech and an ee shape even with weak jaw and stretch scores', () => {
    const quiet = { jawOpen: 0.03 };
    const ee = toFrame(quiet, undefined, 0, DEFAULT_TUNING, landmarks(0.045, 0.62), 1.5);
    expect(ee.mouthOpen).toBeGreaterThan(0.1);
    expect(ee.mouthWide).toBeGreaterThan(0.75);
    expect(ee.mouthPucker).toBe(0);
    const ah = toFrame(quiet, undefined, 0, DEFAULT_TUNING, landmarks(0.18, 0.44), 1.5);
    expect(ah.mouthOpen).toBeGreaterThan(ee.mouthOpen * 3);
    expect(ah.mouthWide).toBeLessThan(ee.mouthWide!);
  });

  it('preserves rounded vowels and closes pressed lips even with the jaw lowered', () => {
    const rounded = toFrame({ mouthPucker: 0.7 }, undefined, 0, DEFAULT_TUNING, landmarks(0.08, 0.24), 1.5);
    expect(rounded.mouthOpen).toBeGreaterThan(0.2);
    expect(rounded.mouthPucker).toBeCloseTo(0.7);
    expect(rounded.mouthWide).toBe(0);
    expect(toFrame({ jawOpen: 0.3 }, undefined, 0, DEFAULT_TUNING, landmarks(0.009, 0.5), 1.5).mouthOpen).toBe(0);
  });

  it('compensates for aspect ratio and camera distance and falls back to the jaw without landmarks', () => {
    const near = toFrame({}, undefined, 0, DEFAULT_TUNING, landmarks(0.075, 0.59, 1, 1), 1);
    const far = toFrame({}, undefined, 0, DEFAULT_TUNING, landmarks(0.075, 0.59, 1.8, 0.5), 1.8);
    expect(far.mouthOpen).toBeCloseTo(near.mouthOpen);
    expect(far.mouthWide).toBeCloseTo(near.mouthWide!);
    expect(toFrame({ jawOpen: 0.2 }, undefined, 0, DEFAULT_TUNING, []).mouthOpen).toBeCloseTo(0.2);
  });
});

describe('isLookingAway', () => {
  it('catches a small head turn plus a small eye turn together', () => {
    // 0.2 rad head + eyes half way: neither alone is past the 0.3 limit, together they are.
    expect(isLookingAway(frame({ headYaw: 0.2 }))).toBe(false);
    expect(isLookingAway(frame({ gazeX: 0.3 }))).toBe(false);
    expect(isLookingAway(frame({ headYaw: 0.2, gazeX: 0.3 }))).toBe(true);
  });

  it('is more sensitive looking down (phone) than up', () => {
    expect(isLookingAway(frame({ headPitch: -0.25 }))).toBe(true);
    expect(isLookingAway(frame({ headPitch: 0.25 }))).toBe(false);
  });

  it('treats both eyes closed as away, unless turned off', () => {
    expect(isLookingAway(frame({ blinkL: 1, blinkR: 1 }))).toBe(true);
    expect(isLookingAway(frame({ blinkL: 1, blinkR: 0 }))).toBe(false);
    expect(isLookingAway(frame({ blinkL: 1, blinkR: 1 }), { ...DEFAULT_TUNING, eyesClosedIsAway: false })).toBe(false);
  });

  it('can flip a head axis from tuning', () => {
    expect(headAngles(matrix(0.3, 0, 0), { ...DEFAULT_TUNING, signYaw: -1 }).yaw).toBeCloseTo(-0.3, 5);
  });
});

describe('calibration', () => {
  it('uses the median, so one glance during calibration does not skew it', () => {
    const frames = [0.30, 0.31, 0.29, 0.30, 1.2].map(p => frame({ headPitch: p }));
    expect(computeCalibration(frames).pitch).toBeCloseTo(0.30);
  });

  it('turns a laptop-camera "looking down" pose back into looking at the screen', () => {
    const neutral = computeCalibration([frame({ headPitch: -0.5 }), frame({ headPitch: -0.5 })]);
    const raw = frame({ headPitch: -0.5, lookingAway: true });
    const out = applyCalibration(raw, neutral);
    expect(out.headPitch).toBeCloseTo(0);
    expect(out.lookingAway).toBe(false);
  });

  it('rebases smile so a resting smile reads 0 and a full smile still reads 1', () => {
    const c = { ...NO_CALIBRATION, smile: 0.2 };
    expect(applyCalibration(frame({ smile: 0.2 }), c).smile).toBeCloseTo(0);
    expect(applyCalibration(frame({ smile: 1 }), c).smile).toBeCloseTo(1);
    expect(applyCalibration(frame({ smile: 0.1 }), c).smile).toBe(0);
  });

  it('caps a very smiley calibration so smiles are still possible', () => {
    expect(computeCalibration([frame({ smile: 0.95 })]).smile).toBe(0.6);
  });

  it('ignores frames with no face and leaves no-face frames alone', () => {
    expect(computeCalibration([{ ...NEUTRAL_FRAME }])).toEqual(NO_CALIBRATION);
    const nf = { ...NEUTRAL_FRAME, headPitch: 0.4 };
    expect(applyCalibration(nf, { ...NO_CALIBRATION, pitch: 0.4 })).toBe(nf);
  });
});

describe('OneEuro', () => {
  it('removes small jitter when holding still', () => {
    const f = new OneEuro();
    let out = 0;
    for (let i = 0; i < 60; i++) out = f.filter(0.5 + (i % 2 ? 0.02 : -0.02), i * 33);
    expect(Math.abs(out - 0.5)).toBeLessThan(0.01);
  });

  it('keeps up with a fast real movement', () => {
    const f = new OneEuro();
    for (let i = 0; i < 10; i++) f.filter(0, i * 33);
    let out = 0;
    for (let i = 10; i < 16; i++) out = f.filter(1, i * 33);
    expect(out).toBeGreaterThan(0.85);
  });
});

describe('ExpressionFilter', () => {
  it('passes a short syllable without making head tracking as sensitive', () => {
    const filter = new ExpressionFilter();
    filter.apply(frame({ t: 0 }));
    const syllable = filter.apply(frame({ t: 33, mouthOpen: 0.16, headYaw: 0.16 }));
    expect(syllable.mouthOpen).toBeGreaterThan(0.08);
    expect(syllable.headYaw).toBeLessThan(0.05);
    const closed = filter.apply(frame({ t: 66 }));
    expect(closed.mouthOpen).toBeLessThan(syllable.mouthOpen * 0.55);
  });

  it('keeps blinks raw and passes no-face frames through', () => {
    const fl = new ExpressionFilter();
    fl.apply(frame({ t: 0, blinkL: 0 }));
    expect(fl.apply(frame({ t: 33, blinkL: 1 })).blinkL).toBe(1);
    const nf = { ...NEUTRAL_FRAME };
    expect(fl.apply(nf)).toBe(nf);
  });
});

describe('lookDirection', () => {
  it('ignores vertical eye readings when the lids are mostly closed', () => {
    expect(lookDirection(frame({ gazeY: -1 })).vertical).toBeLessThan(0);
    expect(lookDirection(frame({ gazeY: -1, blinkL: 0.8, blinkR: 0.8 })).vertical).toBeCloseTo(0);
  });
});

describe('steadyAway', () => {
  it('ignores a quick glance', () => {
    let s = INITIAL_AWAY;
    s = steadyAway(s, true, 0);
    s = steadyAway(s, true, AWAY_AFTER_MS - 50);
    s = steadyAway(s, false, AWAY_AFTER_MS);
    expect(s.away).toBe(false);
  });

  it('switches to away after a sustained look, and back quickly', () => {
    let s = INITIAL_AWAY;
    s = steadyAway(s, true, 0);
    s = steadyAway(s, true, AWAY_AFTER_MS);
    expect(s.away).toBe(true);
    s = steadyAway(s, false, 1000);
    s = steadyAway(s, false, 1000 + BACK_AFTER_MS);
    expect(s.away).toBe(false);
  });
});

import { plausibleCalibration } from './blendshapes';
describe('plausibleCalibration', () => {
  const ok = { ...NO_CALIBRATION, yaw: 0.1, pitch: -0.3, roll: 0.05 };
  it('accepts a normal resting face, including a phone held low (head tipped)', () => {
    expect(plausibleCalibration(ok)).toBe(true);
    expect(plausibleCalibration({ ...ok, pitch: 0.8 })).toBe(true);
  });
  it('rejects a broken neutral face that would make everything read "looking away"', () => {
    expect(plausibleCalibration({ ...ok, pitch: -1.14 })).toBe(false);
    expect(plausibleCalibration({ ...ok, yaw: Number.NaN })).toBe(false);
    expect(plausibleCalibration(null)).toBe(false);
  });
});
