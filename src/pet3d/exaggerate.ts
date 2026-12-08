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
    mouthOpen: boost(f.mouthOpen, 0.04, 0.6),
  };
}
