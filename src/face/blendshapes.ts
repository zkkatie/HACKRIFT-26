// P1: pure mapping from MediaPipe output -> ExpressionFrame. Kept pure so it is unit-testable.
import type { ExpressionFrame } from '../contracts';
import { DEFAULT_TUNING, type FaceTuning } from './tuning';

export type Blendshapes = Record<string, number>;

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/**
 * Head rotation (radians) from MediaPipe's 4x4 facial transformation matrix (column-major).
 * Signs: turn to YOUR right -> yaw +, look up -> pitch +, tilt to YOUR right -> roll +.
 * If one is backwards on a real webcam, flip it in the debug panel (or DEFAULT_TUNING).
 */
export function headAngles(m: ArrayLike<number> | undefined, tune: FaceTuning = DEFAULT_TUNING) {
  if (!m) return { yaw: 0, pitch: 0, roll: 0 };
  const r00 = m[0], r10 = m[1], r20 = m[2], r21 = m[6], r22 = m[10];
  return {
    yaw: tune.signYaw * Math.asin(clamp(-r20, -1, 1)),
    pitch: tune.signPitch * Math.atan2(r21, r22),
    roll: tune.signRoll * Math.atan2(r10, r00),
  };
}

type LookInputs = Pick<ExpressionFrame, 'headYaw' | 'headPitch' | 'gazeX' | 'gazeY' | 'blinkL' | 'blinkR'>;

/**
 * Where the person is actually looking, combining head and eyes (radians from their neutral pose).
 * A 15 deg head turn plus a 15 deg eye turn is clearly off-screen even though neither is big alone.
 */
export function lookDirection(f: LookInputs, tune: FaceTuning = DEFAULT_TUNING) {
  return {
    side: f.headYaw + tune.eyeWeightX * f.gazeX,
    vertical: f.headPitch + tune.eyeWeightY * f.gazeY,
  };
}

export function isLookingAway(f: LookInputs, tune: FaceTuning = DEFAULT_TUNING): boolean {
  const { side, vertical } = lookDirection(f, tune);
  const eyesClosed = tune.eyesClosedIsAway && f.blinkL > 0.7 && f.blinkR > 0.7;
  return Math.abs(side) > tune.awaySide || vertical > tune.awayUp || vertical < -tune.awayDown || eyesClosed;
}

export function toFrame(bs: Blendshapes, matrix: ArrayLike<number> | undefined, t: number, tune: FaceTuning = DEFAULT_TUNING): ExpressionFrame {
  const g = (k: string) => bs[k] ?? 0;
  const { yaw, pitch, roll } = headAngles(matrix, tune);

  // Subject's own left/right. Looking to their right = right eye "out" + left eye "in".
  const gazeX = clamp(((g('eyeLookOutRight') + g('eyeLookInLeft')) - (g('eyeLookOutLeft') + g('eyeLookInRight'))) / 2, -1, 1);
  const gazeY = clamp(((g('eyeLookUpLeft') + g('eyeLookUpRight')) - (g('eyeLookDownLeft') + g('eyeLookDownRight'))) / 2, -1, 1);

  const f: ExpressionFrame = {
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
    lookingAway: false,
  };
  return { ...f, lookingAway: isLookingAway(f, tune) };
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

export function applyCalibration(f: ExpressionFrame, c: Calibration, tune: FaceTuning = DEFAULT_TUNING): ExpressionFrame {
  if (!f.faceFound) return f;
  const out: ExpressionFrame = {
    ...f,
    smile: rebase(f.smile, c.smile),
    browUp: rebase(f.browUp, c.browUp),
    browDown: rebase(f.browDown, c.browDown),
    gazeX: clamp(f.gazeX - c.gazeX, -1, 1), gazeY: clamp(f.gazeY - c.gazeY, -1, 1),
    headYaw: f.headYaw - c.yaw, headPitch: f.headPitch - c.pitch, headRoll: f.headRoll - c.roll,
  };
  return { ...out, lookingAway: isLookingAway(out, tune) };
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
