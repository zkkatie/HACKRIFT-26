// P1: hand gestures with MediaPipe Gesture Recognizer (same package as the face tracker).
// Runs on the same camera frames, a few times a second, fully on-device.
import type { GestureRecognizer } from '@mediapipe/tasks-vision';
import type { Gesture } from '../contracts';

const BASE = import.meta.env.BASE_URL;
const MODELS = [
  `${BASE}mediapipe/gesture_recognizer.task`,
  'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task',
];

const KNOWN = new Set<Gesture>(['Thumb_Up', 'Thumb_Down', 'Open_Palm', 'Closed_Fist', 'Victory', 'Pointing_Up', 'ILoveYou']);

export async function createGestureRecognizer(wasmPath: string): Promise<GestureRecognizer> {
  const { GestureRecognizer, FilesetResolver } = await import('@mediapipe/tasks-vision');
  const fileset = await FilesetResolver.forVisionTasks(wasmPath);
  let lastErr: unknown;
  for (const model of MODELS) {
    for (const delegate of ['GPU', 'CPU'] as const) {
      try {
        return await GestureRecognizer.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: model, delegate },
          runningMode: 'VIDEO',
          numHands: 1,
        });
      } catch (e) { lastErr = e; }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Could not load the gesture model');
}

/**
 * Turns noisy per-frame guesses into a steady gesture: it must be seen with good confidence for
 * HOLD_MS before it shows, and it lingers for LINGER_MS after the hand drops so reactions can play.
 */
export class GestureSmoother {
  static HOLD_MS = 250;
  static LINGER_MS = 900;
  static MIN_SCORE = 0.55; // a real thumbs-up through glasses scored 0.64
  private candidate: Gesture | null = null;
  private since = 0;
  private current: Gesture | null = null;
  private lastSeen = 0;

  update(name: string | undefined, score: number, t: number): Gesture | undefined {
    const g = name && KNOWN.has(name as Gesture) && score >= GestureSmoother.MIN_SCORE ? (name as Gesture) : null;
    if (g !== this.candidate) { this.candidate = g; this.since = t; }
    if (g && t - this.since >= GestureSmoother.HOLD_MS) { this.current = g; this.lastSeen = t; }
    if (g && g === this.current) this.lastSeen = t;
    if (this.current && t - this.lastSeen > GestureSmoother.LINGER_MS) this.current = null;
    return this.current ?? undefined;
  }
}
