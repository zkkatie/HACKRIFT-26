import { describe, expect, it } from 'vitest';
import { NEUTRAL_FRAME, type ExpressionFrame } from '../contracts';
import { CueDetector, summariseCues } from './cues';
import { countSwings } from './motion';

const base: ExpressionFrame = { ...NEUTRAL_FRAME, faceFound: true };

/** Feed `ms` of frames at 30 fps, with `fn` giving the frame at time t. Returns the last snapshot. */
function run(d: CueDetector, from: number, ms: number, fn: (t: number) => Partial<ExpressionFrame>) {
  let snap = d.update({ ...base, t: from, ...fn(from) });
  for (let t = from + 33; t <= from + ms; t += 33) snap = d.update({ ...base, t, ...fn(t) });
  return snap;
}

describe('countSwings', () => {
  it('ignores small wiggles and counts real back-and-forth', () => {
    expect(countSwings([0, 0.01, 0, 0.01, 0], 0.05)).toBe(0);
    expect(countSwings([0, 0.1, 0, 0.1, 0], 0.05)).toBe(3);
  });
});

describe('CueDetector', () => {
  it('sees a nod (pitch up and down) but not a shake', () => {
    const d = new CueDetector();
    const s = run(d, 0, 1500, t => ({ headPitch: Math.sin(t / 1000 * 2 * Math.PI * 2.5) * 0.12 }));
    expect(s.active).toContain('nodding');
    expect(s.active).not.toContain('shaking');
  });

  it('sees a head shake', () => {
    const d = new CueDetector();
    const s = run(d, 0, 1500, t => ({ headYaw: Math.sin(t / 1000 * 2 * Math.PI * 2.5) * 0.15 }));
    expect(s.active).toContain('shaking');
    expect(s.active).not.toContain('nodding');
  });

  it('needs a cue to last before reporting it, and counts episodes', () => {
    const d = new CueDetector();
    expect(run(d, 0, 200, () => ({ browDown: 0.8 })).active).not.toContain('browsDown'); // too short
    expect(run(d, 233, 600, () => ({ browDown: 0.8 })).active).toContain('browsDown');
    run(d, 900, 800, () => ({ browDown: 0 }));
    run(d, 1800, 800, () => ({ browDown: 0.8 }));
    expect(d.update({ ...base, t: 2700, browDown: 0.8 }).counts.browsDown).toBe(2);
  });

  it('reports out of view and hand at face', () => {
    const d = new CueDetector();
    expect(run(d, 0, 1800, () => ({ faceFound: false })).active).toContain('outOfView');
    expect(run(d, 2000, 800, () => ({ handToFace: true })).active).toContain('handToFace');
  });

  it('measures blink rate after 10 s', () => {
    const d = new CueDetector();
    // a blink every 1 s = 60 a minute
    const s = run(d, 0, 12000, t => (t % 1000 < 100 ? { blinkL: 1, blinkR: 1 } : {}));
    expect(s.blinkRate).toBeGreaterThan(50);
    expect(s.active).toContain('blinkingLots');
  });

  it('ignores winks, long closures and missing face time in the blink rate', () => {
    const d = new CueDetector();
    expect(run(d, 0, 8000, t => ({ blinkL: t % 1000 < 100 ? 1 : 0 })).blinkRate).toBeNull();
    expect(run(d, 8033, 4000, () => ({ faceFound: false })).blinkRate).toBeNull();
    const s = run(d, 12066, 3800, t => t < 13200 ? ({ blinkL: 1, blinkR: 1 }) : ({}));
    expect(s.blinkRate).toBe(0);
  });

  it('fires for repeated quiet speech motion and ignores a single open-mouth movement', () => {
    const speech = run(new CueDetector(), 0, 1800, t => ({ mouthOpen: 0.085 + 0.06 * Math.sin(t / 55) }));
    expect(speech.active).toContain('talking');
    const oneMovement = run(new CueDetector(), 0, 1800, t => ({ mouthOpen: t > 250 && t < 1000 ? 0.7 : 0 }));
    expect(oneMovement.counts.talking).toBeUndefined();
  });

  it('separates looking down from looking aside and ignores a short glance', () => {
    const d = new CueDetector();
    expect(run(d, 0, 750, () => ({ lookingAway: true })).counts.lookingAway).toBeUndefined();
    const down = run(d, 800, 1600, () => ({ lookingAway: true, headPitch: -0.31 }));
    expect(down.active).toContain('lookingDown');
    expect(down.counts.lookingAway).toBeUndefined();
    const aside = run(d, 2450, 1500, () => ({ lookingAway: true, headYaw: 0.4 }));
    expect(aside.active).toContain('lookingAway');
  });

  it('keeps a raised-brow episode steady between engage and release thresholds', () => {
    const d = new CueDetector();
    expect(run(d, 0, 550, () => ({ browUp: 0.5 })).active).toContain('browsUp');
    expect(run(d, 580, 600, () => ({ browUp: 0.34 })).counts.browsUp).toBe(1);
    expect(run(d, 1200, 600, () => ({ browUp: 0.08 })).active).not.toContain('browsUp');
  });
});

describe('summariseCues', () => {
  it('writes a short neutral summary', () => {
    expect(summariseCues({ nodding: 3, lookingAway: 2, talking: 9 })).toBe('nodded 3 times, looked away twice');
    expect(summariseCues({})).toBe('nothing notable yet');
  });
});
