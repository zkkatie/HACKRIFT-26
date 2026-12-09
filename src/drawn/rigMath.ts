// Pure maths for the drawn rig: ExpressionFrame -> transforms. Unit tested, no DOM.
import type { ArmPose, ExpressionFrame } from '../contracts';
import type { DrawnLayer } from './types';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const center = (l: DrawnLayer) => ({ x: l.x + l.w / 2, y: l.y + l.h / 2 });

/** 0 = open, 1 = shut. Small dead zone so lids don't flutter. */
export const lid = (blink: number) => clamp((blink - 0.08) / 0.8, 0, 1);

/** Pupil offset inside the eye, in canvas px. */
export function pupilOffset(f: ExpressionFrame, eye: DrawnLayer) {
  return { dx: clamp(f.gazeX, -1, 1) * eye.w * 0.22, dy: -clamp(f.gazeY, -1, 1) * eye.h * 0.16 };
}

/** Brow lift (px, + = up) and tilt (deg, + = inner end down / cross). */
export function brow(f: ExpressionFrame, eyeH: number) {
  return { lift: (f.browUp * 0.22 - f.browDown * 0.1) * eyeH, tilt: f.browDown * 18 - f.browUp * 8 };
}

/**
 * Mouth: -1 = full frown, 0 = flat, +1 = full smile.
 * Smile wins; frowning brows push towards the frown.
 */
export function mouthCurve(f: ExpressionFrame) {
  return clamp(f.smile * 1.25 - f.browDown * 0.9, -1, 1);
}

/** Vertical scale for the chosen mouth layer: flat-ish at 0, full drawing at |1|. */
export const mouthScaleY = (m: number) => 0.18 + 0.82 * Math.abs(m);

/** Horizontal scale: "ee" widens, "oo" narrows. */
export const mouthScaleX = (f: ExpressionFrame) => clamp(1 + (f.mouthWide ?? 0) * 0.25 - (f.mouthPucker ?? 0) * 0.35, 0.55, 1.3);

/** Arm swing in degrees from the drawn pose. Uses arm tracking when present, else a gentle idle. */
export function armAngle(side: 'l' | 'r', arms: ArmPose | undefined, t: number, waving: boolean | undefined): number {
  const s = side === 'l' ? 1 : -1; // positive rotation lifts the arm outward-up on both sides
  if (waving) return s * (35 + Math.sin(t / 110) * 18);
  const upper = arms?.[side]?.[0];
  if (upper !== undefined) {
    // 0 = arm hanging down, PI = straight up. The drawing is roughly a 45° rest pose.
    const lifted = side === 'l' ? -upper : upper;
    return s * clamp(((lifted - 0.8) * 180) / Math.PI * 0.8, -25, 120);
  }
  return s * Math.sin(t / 900 + (side === 'l' ? 0 : 1.7)) * 3;
}

/** Whole-body sway from head roll / yaw, plus a slow breath. */
export function bodyMotion(f: ExpressionFrame, width: number, t: number) {
  return {
    rotate: clamp((f.headRoll * 180) / Math.PI * 0.55, -14, 14),
    dx: clamp(f.headYaw, -0.7, 0.7) * width * 0.06,
    dy: clamp(-f.headPitch, -0.5, 0.5) * width * 0.03,
    breathe: 1 + Math.sin(t / 700) * 0.008,
  };
}

/** Cheeks warm up as you smile. */
export const blushAlpha = (f: ExpressionFrame, rest = 0.3) => clamp(rest + f.smile * 0.7, 0, 1);
/** Anger mark pops in on a strong frown of the brows. */
export const angryAlpha = (f: ExpressionFrame) => clamp((f.browDown - 0.45) / 0.3, 0, 1);
/** Tears only on a strong downturned mouth (or when previewing "sad"). */
export const tearsAlpha = (curve: number) => clamp((-curve - 0.6) / 0.35, 0, 1);

/** Preview overrides (expression buttons in the avatar studio). Tracking leaves these undefined. */
export interface ExpressionOverride { mouth?: number; blush?: number; angry?: number; tears?: number }
