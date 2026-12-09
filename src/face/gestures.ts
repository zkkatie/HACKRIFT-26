// P1: hand gestures with MediaPipe Gesture Recognizer (same package as the face tracker).
// Runs on the same camera frames, a few times a second, fully on-device.
import type { GestureRecognizer } from '@mediapipe/tasks-vision';
import type { Gesture } from '../contracts';
import { countSwings } from './motion';

const BASE = import.meta.env.BASE_URL;
const MODELS = [
  `${BASE}mediapipe/gesture_recognizer.task`,
  'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task',
];

const KNOWN = new Set<Gesture>(['Thumb_Up', 'Thumb_Down', 'Open_Palm', 'Closed_Fist', 'Victory', 'Pointing_Up', 'ILoveYou']);

export async function createGestureRecognizer(wasmPath: string, delegates: readonly ('GPU' | 'CPU')[] = ['GPU', 'CPU']): Promise<GestureRecognizer> {
  const { GestureRecognizer, FilesetResolver } = await import('@mediapipe/tasks-vision');
  const fileset = await FilesetResolver.forVisionTasks(wasmPath);
  let lastErr: unknown;
  for (const model of MODELS) {
    for (const delegate of delegates) {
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

/** An open palm becomes a wave after it moves sideways and reverses direction. */
export class WaveDetector {
  private side: 'l' | 'r' | undefined;
  private positions: { t: number; x: number }[] = [];

  update(side: 'l' | 'r' | undefined, relativeX: number | undefined, t: number): boolean {
    if (side !== this.side || relativeX === undefined || t - (this.positions.at(-1)?.t ?? t) > 300) {
      this.side = side;
      this.positions = [];
    }
    if (!side || relativeX === undefined) return false;
    this.positions.push({ t, x: relativeX });
    this.positions = this.positions.filter(point => t - point.t <= 850);
    return countSwings(this.positions.map(point => point.x), 0.17) > 0;
  }
}
