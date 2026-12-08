import type { ExpressionFrame } from '../contracts';

const units = ['smile', 'mouthOpen', 'blinkL', 'blinkR', 'browUp', 'browDown'] as const;
const signed = ['gazeX', 'gazeY'] as const;
const angles = ['headYaw', 'headPitch', 'headRoll'] as const;
const gestures = new Set(['Thumb_Up', 'Thumb_Down', 'Open_Palm', 'Closed_Fist', 'Victory', 'Pointing_Up', 'ILoveYou']);
const within = (x: unknown, min: number, max: number) =>
  typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max;

function isFrame(value: unknown): value is ExpressionFrame {
  if (!value || typeof value !== 'object') return false;
  const f = value as Record<string, unknown>;
  if (!within(f.t, 0, Number.MAX_SAFE_INTEGER) ||
    typeof f.faceFound !== 'boolean' || typeof f.lookingAway !== 'boolean' ||
    !units.every(k => within(f[k], 0, 1)) || !signed.every(k => within(f[k], -1, 1)) ||
    !angles.every(k => within(f[k], -2 * Math.PI, 2 * Math.PI))) return false;
  if (f.gesture !== undefined && (typeof f.gesture !== 'string' || !gestures.has(f.gesture))) return false;
  if (f.gestureSide !== undefined && f.gestureSide !== 'l' && f.gestureSide !== 'r') return false;
  if (f.waving !== undefined && typeof f.waving !== 'boolean') return false;
  if (f.handToFace !== undefined && typeof f.handToFace !== 'boolean') return false;
  for (const k of ['mouthPucker', 'mouthWide']) {
    if (f[k] !== undefined && !within(f[k], 0, 1)) return false;
  }
  if (f.arms !== undefined) {
    if (!f.arms || typeof f.arms !== 'object' || Array.isArray(f.arms)) return false;
    const arms = f.arms as Record<string, unknown>;
    for (const side of [arms.l, arms.r]) {
      // Smoothed angles may cross the -π/π boundary.
      if (side !== undefined && (!Array.isArray(side) || side.length !== 2 ||
        !side.every(v => typeof v === 'number' && Number.isFinite(v)))) return false;
    }
  }
  return true;
}

export function readExpressionFrame(value: unknown): ExpressionFrame | undefined {
  if (!isFrame(value)) return;
  const f = value;
  return {
    t: f.t, faceFound: f.faceFound, lookingAway: f.lookingAway,
    smile: f.smile, mouthOpen: f.mouthOpen, blinkL: f.blinkL, blinkR: f.blinkR, browUp: f.browUp, browDown: f.browDown,
    gazeX: f.gazeX, gazeY: f.gazeY, headYaw: f.headYaw, headPitch: f.headPitch, headRoll: f.headRoll,
    gesture: f.gesture, mouthPucker: f.mouthPucker, mouthWide: f.mouthWide, handToFace: f.handToFace,
    gestureSide: f.gestureSide, waving: f.waving,
    arms: f.arms && { l: f.arms.l, r: f.arms.r },
  };
}
