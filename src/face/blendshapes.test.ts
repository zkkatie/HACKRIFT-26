import { describe, expect, it } from 'vitest';
import { NEUTRAL_FRAME, type ExpressionFrame } from '../contracts';
import {
  AWAY_AFTER_MS, BACK_AFTER_MS, INITIAL_AWAY, NO_CALIBRATION,
  applyCalibration, computeCalibration, headAngles, smooth, steadyAway, toFrame,
} from './blendshapes';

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
    const a = headAngles(matrix(0.3, -0.2, 0.1));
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

describe('smooth', () => {
  it('moves halfway by default but keeps blinks instant', () => {
    const out = smooth(frame({ smile: 0 }), frame({ smile: 1, blinkL: 1 }));
    expect(out.smile).toBeCloseTo(0.5);
    expect(out.blinkL).toBe(1);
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
