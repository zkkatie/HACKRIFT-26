// P1: arm tracking with MediaPipe Pose Landmarker (lite model, same package as the face tracker).
// We only use 6 points: both shoulders, elbows and wrists. On-device, a few times a second.
import type { NormalizedLandmark, PoseLandmarker } from '@mediapipe/tasks-vision';
import type { ArmPose } from '../contracts';

const BASE = import.meta.env.BASE_URL;
const MODELS = [
  `${BASE}mediapipe/pose_landmarker_lite.task`,
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task',
];

export async function createPoseLandmarker(wasmPath: string, delegates: readonly ('GPU' | 'CPU')[] = ['GPU', 'CPU']): Promise<PoseLandmarker> {
  const { PoseLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
  const fileset = await FilesetResolver.forVisionTasks(wasmPath);
  let lastErr: unknown;
  for (const model of MODELS) {
    for (const delegate of delegates) {
      try {
        return await PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: model, delegate },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      } catch (e) { lastErr = e; }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Could not load the pose model');
}

// MediaPipe pose indices (the person's own left/right).
const L_SHOULDER = 11, R_SHOULDER = 12, L_ELBOW = 13, R_ELBOW = 14, L_WRIST = 15, R_WRIST = 16;
const SEEN = 0.6; // visibility needed to trust a point
type Point = { x: number; y: number };

export function matchGestureHand(wrist: Point, pose: NormalizedLandmark[] | undefined, faceX = 0.5): 'l' | 'r' {
  const distance = (index: number) => {
    const p = pose?.[index];
    return p && p.visibility >= SEEN ? Math.hypot(wrist.x - p.x, wrist.y - p.y) : Infinity;
  };
  const left = distance(L_WRIST), right = distance(R_WRIST);
  // A visible body wrist is more reliable than image side when the hands cross.
  if (Math.min(left, right) < 0.12 && Math.abs(left - right) > 0.025) return left < right ? 'l' : 'r';
  return wrist.x > faceX ? 'l' : 'r';
}

/**
 * Landmarks -> arm angles. The camera image isn't mirrored, so x is flipped to make the pet act like a mirror.
 * aspect = video width / height (landmarks are 0..1 on both axes, so x needs stretching to get true angles).
 */
export function armsFromPose(lm: NormalizedLandmark[] | undefined, aspect: number): ArmPose {
  if (!lm || lm.length < 17) return {};
  const vis = (i: number) => (lm[i].visibility ?? 0) >= SEEN;
  // Screen-space vector (mirrored), y pointing down. angle 0 = straight down, + = towards screen right.
  const angle = (a: number, b: number) => Math.atan2(-(lm[b].x - lm[a].x) * aspect, lm[b].y - lm[a].y);
  const side = (sh: number, el: number, wr: number): [number, number] | undefined => {
    if (!vis(sh) || !vis(el)) return undefined;
    const upper = angle(sh, el);
    const lower = vis(wr) ? angle(el, wr) : upper;
    return [upper, lower];
  };
  // Mirror: your right arm shows on the right of the screen.
  return { r: side(R_SHOULDER, R_ELBOW, R_WRIST), l: side(L_SHOULDER, L_ELBOW, L_WRIST) };
}

/** True when a hand (wrist or fingertip) is at the face. Distances are scaled by shoulder width, so it works near or far. */
export function handNearFace(lm: NormalizedLandmark[] | undefined, aspect: number): boolean {
  if (!lm || lm.length < 21) return false;
  const ok = (i: number) => (lm[i].visibility ?? 0) >= 0.5;
  if (!ok(0) || !ok(L_SHOULDER) || !ok(R_SHOULDER)) return false;
  const d = (a: number, b: number) => Math.hypot((lm[a].x - lm[b].x) * aspect, lm[a].y - lm[b].y);
  const shoulders = d(L_SHOULDER, R_SHOULDER);
  // 0 = nose; 15/16 wrists; 19/20 index fingers
  return [15, 16, 19, 20].some(i => ok(i) && d(i, 0) < shoulders * 0.55);
}

/** Shortest signed difference between two angles. */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Smooths arm angles and holds the last pose briefly when an arm drops out for a moment,
 * so the pet's arm doesn't snap back to its side on a single missed frame.
 */
export class ArmSmoother {
  static HOLD_MS = 350;
  static ALPHA = 0.45;
  private cur: { l?: [number, number]; r?: [number, number] } = {};
  private seen = { l: -Infinity, r: -Infinity };
  private bends: Record<'l' | 'r', { angle: number; t: number } | undefined> = { l: undefined, r: undefined };

  fromLandmarks(points: NormalizedLandmark[] | undefined, aspect: number, t: number): ArmPose | undefined {
    const pose = armsFromPose(points, aspect);
    for (const side of ['l', 'r'] as const) {
      const arm = pose[side];
      if (!arm) continue;
      const wrist = points?.[side === 'l' ? L_WRIST : R_WRIST];
      if (wrist && wrist.visibility >= SEEN) this.bends[side] = { angle: wrap(arm[1] - arm[0]), t };
      else if (this.bends[side]) {
        const last = this.bends[side];
        const remaining = 1 - Math.min(1, Math.max(0, (t - last.t - 200) / 450));
        arm[1] = arm[0] + last.angle * remaining;
      }
    }
    return this.update(pose, t);
  }

  update(p: ArmPose, t: number): ArmPose | undefined {
    for (const k of ['l', 'r'] as const) {
      const m = p[k], c = this.cur[k];
      if (m) {
        this.seen[k] = t;
        this.cur[k] = c
          ? [c[0] + wrap(m[0] - c[0]) * ArmSmoother.ALPHA, c[1] + wrap(m[1] - c[1]) * ArmSmoother.ALPHA]
          : m;
      } else if (t - this.seen[k] > ArmSmoother.HOLD_MS) {
        this.cur[k] = undefined;
      }
    }
    return this.cur.l || this.cur.r ? { l: this.cur.l, r: this.cur.r } : undefined;
  }
}

/**
 * Can the camera see a hand at all? (wrist or index fingertip, either side)
 * Used to skip the hand-gesture model, the most expensive extra, while your hands are out of view.
 */
export function handsInView(lm: NormalizedLandmark[] | undefined): boolean {
  if (!lm || lm.length < 21) return false;
  return [15, 16, 19, 20].some(i => (lm[i].visibility ?? 0) >= 0.3 && lm[i].y < 1.05);
}
