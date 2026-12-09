// P1: keeps tracking smooth on slower laptops.
// The face model must run every frame; the hand and body models are extras. If the face model alone is
// taking a big slice of each frame, the extras run half as often (every 6th frame instead of every 3rd).
// Hysteresis stops it flipping back and forth.
export class TrackingBudget {
  static SLOW_MS = 24;  // face detection slower than this (smoothed) -> ease off the extras
  static FAST_MS = 14;  // back under this -> full rate again
  private ema = 0;
  /** 1 = normal rate, 2 = half rate for the hand and body models. */
  stride = 1;
  record(faceMs: number): number {
    this.ema = this.ema === 0 ? faceMs : this.ema * 0.9 + faceMs * 0.1;
    if (this.stride === 1 && this.ema > TrackingBudget.SLOW_MS) this.stride = 2;
    else if (this.stride === 2 && this.ema < TrackingBudget.FAST_MS) this.stride = 1;
    return this.stride;
  }
  get averageMs() { return this.ema; }
}
