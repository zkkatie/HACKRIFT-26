// Cartoon exaggeration: real faces move a little, cartoons should move a lot.
// MediaPipe often reports a clear, happy smile as only 0.3 to 0.5, so the pet looked half-hearted.
// This curve ignores tiny twitches, then ramps up fast: a real smile reads as a big grin.
// Only the drawing uses this. The check-in and baseline still get the honest numbers.
import type { ExpressionFrame } from '../contracts';

const c01 = (v: number) => Math.min(1, Math.max(0, v));

/** Dead zone, then gain, then ease-out so it saturates gently. */
export function boost(v: number, dead: number, full: number): number {
  const x = c01((v - dead) / (full - dead));
  return 1 - (1 - x) * (1 - x);
}

export function exaggerate(f: ExpressionFrame): ExpressionFrame {
  return {
    ...f,
    smile: boost(f.smile, 0.08, 0.55),
    // Brows are smaller signals and thick spectacle frames can hide them, so boost them too.
    browUp: boost(f.browUp, 0.06, 0.5),
    browDown: boost(f.browDown, 0.08, 0.5),
    mouthOpen: boost(f.mouthOpen, 0.025, 0.52),
    mouthPucker: boost(f.mouthPucker ?? 0, 0.16, 0.72),
    mouthWide: boost(f.mouthWide ?? 0, 0.08, 0.58),
    ...sharpenEyes(f.blinkL, f.blinkR),
  };
}

/**
 * Makes winks crisp. The face model "leaks": closing one eye also half-closes the other in its numbers.
 * - Both eyes clearly closing together: a normal blink, close both.
 * - One eye clearly more closed than the other: a wink. Close that eye fully, open the other one.
 * - Otherwise pass through with a little dead zone so eyes don't flutter.
 */
export function sharpenEyes(l: number, r: number): { blinkL: number; blinkR: number } {
  const hi = Math.max(l, r), lo = Math.min(l, r), gap = hi - lo;
  if (lo > 0.45) return { blinkL: 1, blinkR: 1 };                         // blink
  if (hi > 0.4 && gap > 0.2) {                                             // wink
    const closed = boost(hi, 0.3, 0.55);
    const open = c01(lo - hi * 0.5);                                       // remove the leak from the other eye
    return l > r ? { blinkL: closed, blinkR: open } : { blinkL: open, blinkR: closed };
  }
  return { blinkL: c01((l - 0.1) / 0.8), blinkR: c01((r - 0.1) / 0.8) };
}

/**
 * Turns the (noisy) smile level into clean "you just started smiling" moments.
 * Hysteresis: must go above ON (and stay there briefly) to count, and drop below OFF before it can count again.
 * Cooldown stops a flickery smile from firing over and over.
 * Works on the exaggerated smile (0..1).
 */
export class SmileTrigger {
  static ON = 0.7; static OFF = 0.35; static HOLD_MS = 150; static COOLDOWN_MS = 2000;
  private smiling = false;
  private aboveSince = -1;
  private last = -Infinity;
  /** Returns true exactly once at the start of each smile. `now` in ms. */
  update(smile: number, now: number): boolean {
    if (this.smiling) {
      if (smile < SmileTrigger.OFF) { this.smiling = false; this.aboveSince = -1; }
      return false;
    }
    if (smile < SmileTrigger.ON) { this.aboveSince = -1; return false; }
    if (this.aboveSince < 0) this.aboveSince = now;
    if (now - this.aboveSince < SmileTrigger.HOLD_MS) return false;
    this.smiling = true;
    if (now - this.last < SmileTrigger.COOLDOWN_MS) return false;
    this.last = now;
    return true;
  }
}
