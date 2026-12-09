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
/**
 * gazeTrust (0..1) scales how much the eyes count. It drops for people whose eye readings are noisy,
 * e.g. glasses with reflections, so head direction does the work for them (see calibration).
 */
export function lookDirection(f: LookInputs, tune: FaceTuning = DEFAULT_TUNING, gazeTrust = 1) {
  // Up/down eye readings get unreliable as the eyelids close (looking down droops them), so fade
  // the eyes' vertical contribution out as the lids close and lean on head pitch instead.
  const lids = (f.blinkL + f.blinkR) / 2;
  const lidTrust = clamp(1 - (lids - 0.3) / 0.4);
  return {
    side: f.headYaw + tune.eyeWeightX * f.gazeX * gazeTrust,
    vertical: f.headPitch + tune.eyeWeightY * f.gazeY * lidTrust * gazeTrust,
  };
}

export function isLookingAway(f: LookInputs, tune: FaceTuning = DEFAULT_TUNING, gazeTrust = 1): boolean {
  const { side, vertical } = lookDirection(f, tune, gazeTrust);
  const eyesClosed = tune.eyesClosedIsAway && f.blinkL > 0.7 && f.blinkR > 0.7;
  return Math.abs(side) > tune.awaySide || vertical > tune.awayUp || vertical < -tune.awayDown || eyesClosed;
}

type Point = { x: number; y: number };

/** Measure the inner lip gap and width relative to the outer eye corners. */
function lipGeometry(points: readonly Point[], aspect: number) {
  const distance = (a: number, b: number) => {
    const left = points[a], right = points[b];
    return left && right ? Math.hypot((left.x - right.x) * aspect, left.y - right.y) : NaN;
  };
  const eyeSpan = distance(33, 263);
  const gap = distance(13, 14) / eyeSpan;
  const width = distance(78, 308) / eyeSpan;
  if (eyeSpan > 0.02 && Number.isFinite(gap) && Number.isFinite(width)) return { gap, width };
}

export function toFrame(
  bs: Blendshapes, matrix: ArrayLike<number> | undefined, t: number, tune: FaceTuning = DEFAULT_TUNING,
  points?: readonly Point[], aspect = 1,
): ExpressionFrame {
  const g = (k: string) => bs[k] ?? 0;
  const { yaw, pitch, roll } = headAngles(matrix, tune);

  // Subject's own left/right. Looking to their right = right eye "out" + left eye "in".
  const gazeX = clamp(tune.signGazeX * ((g('eyeLookOutRight') + g('eyeLookInLeft')) - (g('eyeLookOutLeft') + g('eyeLookInRight'))) / 2, -1, 1);
  const [blinkL, blinkR] = tune.swapEyes ? [g('eyeBlinkRight'), g('eyeBlinkLeft')] : [g('eyeBlinkLeft'), g('eyeBlinkRight')];
  const gazeY = clamp(((g('eyeLookUpLeft') + g('eyeLookUpRight')) - (g('eyeLookDownLeft') + g('eyeLookDownRight'))) / 2, -1, 1);
  const lips = points && lipGeometry(points, aspect);
  const jaw = clamp(g('jawOpen') - 0.65 * g('mouthClose'));
  const lipOpen = lips ? clamp((lips.gap - 0.015) / 0.24) : 0;
  // The inner lip gap picks up small syllables and keeps pressed lips shut even when the jaw drops.
  const mouthOpen = lips ? Math.max(lipOpen, jaw * clamp((lips.gap - 0.015) / 0.035)) : jaw;
  const stretch = 0.85 * (g('mouthStretchLeft') + g('mouthStretchRight'));
  const seenWidth = lips ? clamp((lips.width - 0.42) / 0.24) * clamp(lipOpen / 0.12) : 0;

  const f: ExpressionFrame = {
    t,
    faceFound: true,
    smile: clamp((g('mouthSmileLeft') + g('mouthSmileRight')) / 2),
    mouthOpen,
    // Mouth shapes for lip-sync: "oo/o" pushes the lips forward, "ee" stretches them sideways.
    mouthPucker: clamp(Math.max(g('mouthPucker'), g('mouthFunnel') * 0.85)),
    mouthWide: clamp(Math.max(stretch, seenWidth)),
    blinkL: clamp(blinkL),
    blinkR: clamp(blinkR),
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
  /** Resting eyelid level. Glasses (frames, glare) often make open eyes read as half closed. */
  blinkL: number; blinkR: number;
  /** How jumpy the eye readings were while holding still. High = glasses glare / poor light. */
  gazeNoise: number;
}

export const NO_CALIBRATION: Calibration = {
  yaw: 0, pitch: 0, roll: 0, gazeX: 0, gazeY: 0, smile: 0, browUp: 0, browDown: 0, blinkL: 0, blinkR: 0, gazeNoise: 0,
};

/** How much to trust eye direction for this person: 1 = clean readings, 0 = too noisy (use head only). */
export function gazeTrust(c: Calibration): number {
  return clamp(1 - (c.gazeNoise - 0.04) / 0.12);
}

const std = (xs: number[]) => {
  if (xs.length < 2) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
};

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
    // Capped so a blink during calibration can't make the eyes unable to close.
    blinkL: Math.min(0.5, m('blinkL')),
    blinkR: Math.min(0.5, m('blinkR')),
    gazeNoise: (std(f.map(x => x.gazeX)) + std(f.map(x => x.gazeY))) / 2,
  };
}

/**
 * A resting face is roughly facing the camera. A "neutral" more than ~40-50 degrees off was recorded during
 * a glitch (or saved by an older, broken version) and would make every later reading look away. Reject it.
 */
export function plausibleCalibration(c: Partial<Calibration> | null | undefined): c is Calibration {
  if (!c) return false;
  const ok = (v: unknown, max: number) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= max;
  return ok(c.yaw, 0.7) && ok(c.pitch, 0.9) && ok(c.roll, 0.6) && ok(c.gazeX ?? 0, 1) && ok(c.gazeY ?? 0, 1);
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
    blinkL: rebase(f.blinkL, c.blinkL),
    blinkR: rebase(f.blinkR, c.blinkR),
    gazeX: clamp(f.gazeX - c.gazeX, -1, 1), gazeY: clamp(f.gazeY - c.gazeY, -1, 1),
    headYaw: f.headYaw - c.yaw, headPitch: f.headPitch - c.pitch, headRoll: f.headRoll - c.roll,
  };
  return { ...out, lookingAway: isLookingAway(out, tune, gazeTrust(c)) };
}

// ---------------------------------------------------------------------------------------------

// ---------------------------------------------------------------------------------------------
// One Euro filter (Casiez et al. 2012): heavy smoothing when you hold still (no jitter), light
// smoothing when you move fast (no lag). The standard filter for face and hand tracking.

export class OneEuro {
  private x: number | null = null;
  private dx = 0;
  private t = 0;
  constructor(private minCutoff = 1.2, private beta = 0.4, private dCutoff = 1) {}

  private static alpha(cutoff: number, dt: number) {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }

  filter(value: number, tMs: number): number {
    if (this.x === null) { this.x = value; this.t = tMs; return value; }
    const dt = Math.max(1e-3, (tMs - this.t) / 1000);
    this.t = tMs;
    const aD = OneEuro.alpha(this.dCutoff, dt);
    this.dx = aD * ((value - this.x) / dt) + (1 - aD) * this.dx;
    const a = OneEuro.alpha(this.minCutoff + this.beta * Math.abs(this.dx), dt);
    this.x = a * value + (1 - a) * this.x;
    return this.x;
  }

  reset() { this.x = null; this.dx = 0; }
}

const FILTERED = ['smile', 'mouthOpen', 'mouthPucker', 'mouthWide', 'browUp', 'browDown', 'gazeX', 'gazeY', 'headYaw', 'headPitch', 'headRoll'] as const;

/** Smooths every continuous channel of an ExpressionFrame. Blinks stay raw so they look snappy. */
export class ExpressionFilter {
  // Mouth channels need to follow short syllables. Head pose and brows still get heavier smoothing.
  private f = Object.fromEntries(FILTERED.map(k => [k, k.startsWith('mouth') ? new OneEuro(5, 0.8) : new OneEuro()])) as Record<(typeof FILTERED)[number], OneEuro>;

  apply(frame: ExpressionFrame): ExpressionFrame {
    if (!frame.faceFound) return frame;
    const out = { ...frame };
    for (const k of FILTERED) {
      const v = frame[k];
      if (typeof v === 'number') out[k] = this.f[k].filter(v, frame.t);
    }
    return out;
  }

  reset() { for (const k of FILTERED) this.f[k].reset(); }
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
