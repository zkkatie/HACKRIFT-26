// P1: pure mapping from MediaPipe output -> ExpressionFrame. Kept pure so it is unit-testable.
import type { ExpressionFrame } from '../contracts';

export type Blendshapes = Record<string, number>;

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/**
 * Head rotation from MediaPipe's 4x4 facial transformation matrix (column-major).
 * TODO(P1): verify signs on a real webcam (turn head right -> yaw should go +).
 */
export function headAngles(m: ArrayLike<number> | undefined) {
  if (!m) return { yaw: 0, pitch: 0, roll: 0 };
  const r00 = m[0], r10 = m[1], r20 = m[2], r21 = m[6], r22 = m[10];
  return {
    yaw: Math.asin(clamp(-r20, -1, 1)),
    pitch: Math.atan2(r21, r22),
    roll: Math.atan2(r10, r00),
  };
}

const LOOK_AWAY_YAW = 0.45;   // ~26 deg  — tune
const LOOK_AWAY_PITCH = 0.4;  // ~23 deg  — tune
const LOOK_AWAY_GAZE = 0.55;  // tune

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
    lookingAway: Math.abs(yaw) > LOOK_AWAY_YAW || Math.abs(pitch) > LOOK_AWAY_PITCH || Math.abs(gazeX) > LOOK_AWAY_GAZE,
  };
}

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
