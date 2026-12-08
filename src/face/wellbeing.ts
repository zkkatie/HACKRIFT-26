// P1: extra face signals for the daily check-in, compared later against the user's OWN baseline.
// These are patterns, not a diagnosis: we never label a person, we only say "more/less than your usual".
import type { ExpressionFrame } from '../contracts';

const BLINK_CLOSED = 0.5;  // eyelids count as "closed" above this...
const BLINK_OPEN = 0.25;   // ...and "open again" below this (hysteresis avoids double counting)
const HEAD_DOWN = -0.2;    // ~11 deg below the user's neutral pose

export interface FaceSignals {
  blinkRate: number;      // blinks per minute of visible face
  expressiveness: number; // 0..1
  headDownRatio: number;  // 0..1
}

export class FaceSignalAccumulator {
  private blinks = 0;
  private closed = false;
  private faceFrames = 0;
  private headDown = 0;
  private firstT: number | null = null;
  private lastT = 0;
  private visibleMs = 0;
  // Running sums for standard deviation of each expressive channel.
  private sums = { smile: [0, 0], mouthOpen: [0, 0], browUp: [0, 0], browDown: [0, 0] };

  add(f: ExpressionFrame): void {
    if (this.firstT !== null && f.faceFound) this.visibleMs += Math.min(200, f.t - this.lastT);
    this.firstT ??= f.t;
    this.lastT = f.t;
    if (!f.faceFound) return;
    this.faceFrames++;

    const lid = (f.blinkL + f.blinkR) / 2;
    if (!this.closed && lid > BLINK_CLOSED) { this.closed = true; this.blinks++; }
    else if (this.closed && lid < BLINK_OPEN) this.closed = false;

    if (f.headPitch < HEAD_DOWN) this.headDown++;

    for (const k of Object.keys(this.sums) as (keyof typeof this.sums)[]) {
      this.sums[k][0] += f[k];
      this.sums[k][1] += f[k] * f[k];
    }
  }

  result(): FaceSignals | null {
    const n = this.faceFrames;
    if (n < 30 || this.visibleMs < 3000) return null; // not enough to say anything
    const sd = ([s, s2]: number[]) => Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2));
    const spread = Object.values(this.sums).map(sd);
    const meanSd = spread.reduce((a, b) => a + b, 0) / spread.length;
    return {
      blinkRate: Math.round((this.blinks / (this.visibleMs / 60000)) * 10) / 10,
      // A very animated face has a mean spread around 0.2-0.25; scale so that reads near 1.
      expressiveness: Math.min(1, Math.round(meanSd * 4 * 1000) / 1000),
      headDownRatio: Math.round((this.headDown / n) * 1000) / 1000,
    };
  }
}
