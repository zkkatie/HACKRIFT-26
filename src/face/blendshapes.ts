// P1: pure mapping from MediaPipe output -> ExpressionFrame. Kept pure so it is unit-testable.
import type { ExpressionFrame } from '../contracts';

export type Blendshapes = Record<string, number>;

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/**
 * Sign fixes for head pose. Open the app with ?debug and check:
 *   turn head to YOUR right -> yaw goes +,  look up -> pitch goes +,  tilt head to YOUR right -> roll goes +.
 * If one goes the wrong way, flip its sign here (1 -> -1). Nothing else needs to change.
 */
export const HEAD_SIGN = { yaw: 1, pitch: 1, roll: 1 };

/** Head rotation (radians) from MediaPipe's 4x4 facial transformation matrix (column-major). */
export function headAngles(m: ArrayLike<number> | undefined) {
  if (!m) return { yaw: 0, pitch: 0, roll: 0 };
  const r00 = m[0], r10 = m[1], r20 = m[2], r21 = m[6], r22 = m[10];
  return {
    yaw: HEAD_SIGN.yaw * Math.asin(clamp(-r20, -1, 1)),
    pitch: HEAD_SIGN.pitch * Math.atan2(r21, r22),
    roll: HEAD_SIGN.roll * Math.atan2(r10, r00),
  };
}

// "Looking away" thresholds, measured from the user's calibrated neutral pose.
export const LOOK_AWAY_YAW = 0.45;   // ~26 deg
export const LOOK_AWAY_PITCH = 0.4;  // ~23 deg
export const LOOK_AWAY_GAZE = 0.55;

export function isLookingAway(yaw: number, pitch: number, gazeX: number): boolean {
  return Math.abs(yaw) > LOOK_AWAY_YAW || Math.abs(pitch) > LOOK_AWAY_PITCH || Math.abs(gazeX) > LOOK_AWAY_GAZE;
}

export function toFrame(bs: Blendshapes, matrix: ArrayLike<number> | undefined, t: number): ExpressionFrame {
  const g = (k: string) => bs[k] ?? 0;
  const { yaw, pitch, roll } = headAngles(matrix);

  // Subject's own left/right. Looking to their right = right eye "out" + left eye "in".
  const gazeX = clamp(((g('eyeLookOutRight') + g('eyeLookInLeft')) - (g('eyeLookOutLeft') + g('eyeLookInRight'))) / 2, -1, 1);
  const gazeY = clamp(((g('eyeLookUpLeft') + g('eyeLookUpRight')) - (g('eyeLookDownLeft') + g('eyeLookDownRight'))) / 2, -1, 1);

  return {
    t,
    faceFound: true,
    smile: clamp((g('mouthSmileLeft') + g('mouthSmileRight')) / 2),
    mouthOpen: clamp(g('jawOpen')),
    blinkL: clamp(g('eyeBlinkLeft')),
    blinkR: clamp(g('eyeBlinkRight')),
    browUp: clamp(g('browInnerUp')),
    browDown: clamp((g('browDownLeft') + g('browDownRight')) / 2),
    gazeX, gazeY,
    headYaw: yaw, headPitch: pitch, headRoll: roll,
    lookingAway: isLookingAway(yaw, pitch, gazeX),
  };
}

// ---------------------------------------------------------------------------------------------
// Calibration: everyone's "resting face" is different, and a laptop camera usually sits below
// the face, so a normal pose can read as "looking down". We record ~1.5 s of the user's neutral
// face and measure everything relative to that.

export interface Calibration {
  yaw: number; pitch: number; roll: number;
  gazeX: number; gazeY: number;
  smile: number; browUp: number; browDown: number;
}

export const NO_CALIBRATION: Calibration = { yaw: 0, pitch: 0, roll: 0, gazeX: 0, gazeY: 0, smile: 0, browUp: 0, browDown: 0 };

const median = (xs: number[]) => {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b), mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

/** Neutral pose from raw (uncalibrated) frames. Median, so a blink or glance during calibration doesn't skew it. */
export function computeCalibration(frames: ExpressionFrame[]): Calibration {
  const f = frames.filter(x => x.faceFound);
  if (f.length === 0) return NO_CALIBRATION;
  const m = (key: keyof ExpressionFrame) => median(f.map(x => x[key] as number));
  return {
    yaw: m('headYaw'), pitch: m('headPitch'), roll: m('headRoll'),
    gazeX: m('gazeX'), gazeY: m('gazeY'),
    // Cap resting levels so an unusually smiley calibration can't make smiles impossible.
    smile: Math.min(0.6, m('smile')),
    browUp: Math.min(0.6, m('browUp')),
    browDown: Math.min(0.6, m('browDown')),
  };
}

/** Re-scale v so the user's resting level reads 0 and full intensity still reads 1. */
const rebase = (v: number, rest: number) => clamp((v - rest) / (1 - rest));

export function applyCalibration(f: ExpressionFrame, c: Calibration): ExpressionFrame {
  if (!f.faceFound) return f;
  const headYaw = f.headYaw - c.yaw, headPitch = f.headPitch - c.pitch, headRoll = f.headRoll - c.roll;
  const gazeX = clamp(f.gazeX - c.gazeX, -1, 1), gazeY = clamp(f.gazeY - c.gazeY, -1, 1);
  return {
    ...f,
    smile: rebase(f.smile, c.smile),
    browUp: rebase(f.browUp, c.browUp),
    browDown: rebase(f.browDown, c.browDown),
    gazeX, gazeY, headYaw, headPitch, headRoll,
    lookingAway: isLookingAway(headYaw, headPitch, gazeX),
  };
}

// ---------------------------------------------------------------------------------------------

/** Exponential smoothing so the pet doesn't jitter. alpha: 0 = frozen, 1 = raw. */
export function smooth(prev: ExpressionFrame, next: ExpressionFrame, alpha = 0.5): ExpressionFrame {
  if (!prev.faceFound) return next;
  const l = (a: number, b: number) => a + (b - a) * alpha;
  return {
    ...next,
    smile: l(prev.smile, next.smile), mouthOpen: l(prev.mouthOpen, next.mouthOpen),
    blinkL: next.blinkL, blinkR: next.blinkR, // blinks stay snappy
    browUp: l(prev.browUp, next.browUp), browDown: l(prev.browDown, next.browDown),
    gazeX: l(prev.gazeX, next.gazeX), gazeY: l(prev.gazeY, next.gazeY),
    headYaw: l(prev.headYaw, next.headYaw), headPitch: l(prev.headPitch, next.headPitch), headRoll: l(prev.headRoll, next.headRoll),
  };
}

/**
 * Hysteresis for lookingAway so a quick glance doesn't make the pet flicker:
 * it switches to "away" only after AWAY_AFTER_MS, and back after BACK_AFTER_MS.
 */
export const AWAY_AFTER_MS = 300;
export const BACK_AFTER_MS = 150;

export interface AwayState { away: boolean; since: number | null }
export const INITIAL_AWAY: AwayState = { away: false, since: null };

export function steadyAway(state: AwayState, rawAway: boolean, t: number): AwayState {
  if (rawAway === state.away) return { away: state.away, since: null };
  const since = state.since ?? t;
  const wait = rawAway ? AWAY_AFTER_MS : BACK_AFTER_MS;
  return t - since >= wait ? { away: rawAway, since: null } : { away: state.away, since };
}
