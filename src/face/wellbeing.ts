// P1: extra face signals for the daily check-in, compared later against the user's OWN baseline.
// These are patterns, not a diagnosis: we never label a person, we only say "more/less than your usual".
import type { ExpressionFrame } from '../contracts';
import { BlinkTracker } from './blinks';

const HEAD_DOWN = -0.2;    // ~11 deg below the user's neutral pose

export interface FaceSignals {
  blinkRate: number;      // blinks per minute of visible face
  expressiveness: number; // 0..1
  headDownRatio: number;  // 0..1
}

export class FaceSignalAccumulator {
  private blinks = 0;
  private blink = new BlinkTracker();
  private faceFrames = 0;
  private headDown = 0;
  private lastSeen: number | undefined;
  private visibleMs = 0;
  // Running sums for standard deviation of each expressive channel.
  private sums = { smile: [0, 0], mouthOpen: [0, 0], browUp: [0, 0], browDown: [0, 0] };

  add(f: ExpressionFrame): void {
    if (this.blink.update(f)) this.blinks++;
    if (this.lastSeen !== undefined && f.faceFound) {
      const span = f.t - this.lastSeen;
      if (span > 0 && span <= 200) this.visibleMs += span;
    }
    this.lastSeen = f.faceFound ? f.t : undefined;
    if (!f.faceFound) return;
    this.faceFrames++;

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
