import type { ExpressionFrame } from '../contracts';

const CLOSE_LEVEL = 0.52;
const REOPEN_LEVEL = 0.30;

/** Count a short bilateral closure after the eyes reopen. Ignore winks and tracking gaps. */
export class BlinkTracker {
  private closedAt: number | undefined;
  private lastSeen: number | undefined;

  update(f: ExpressionFrame): boolean {
    if (!f.faceFound || (this.lastSeen !== undefined && f.t - this.lastSeen > 200)) this.closedAt = undefined;
    this.lastSeen = f.faceFound ? f.t : undefined;
    if (!f.faceFound) return false;
    if (Math.min(f.blinkL, f.blinkR) >= CLOSE_LEVEL) {
      this.closedAt ??= f.t;
    } else if (Math.max(f.blinkL, f.blinkR) <= REOPEN_LEVEL && this.closedAt !== undefined) {
      const duration = f.t - this.closedAt;
      this.closedAt = undefined;
      return duration >= 24 && duration <= 400;
    }
    return false;
  }
}
