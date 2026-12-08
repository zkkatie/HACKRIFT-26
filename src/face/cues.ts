// P1: non-verbal cues. Reports what the camera can actually SEE ("nodding", "looking away",
// "hand at face"), never a guessed emotion ("sad", "angry").
//
// Why: a face doesn't reliably show which emotion someone feels (Barrett et al., 2019). The same
// frown can mean concentration, confusion or a headache. So we describe behaviour and leave the
// meaning to the humans on the call, who have the context. Everything runs on-device from the same
// expression numbers the pet already uses; no video and no extra data.
import type { ExpressionFrame } from '../contracts';
import { BlinkTracker } from './blinks';
import { countSwings } from './motion';

export const EMPTY_CUES: CueSnapshot = { active: [], counts: {}, blinkRate: null };

export type CueId =
  | 'nodding' | 'shaking' | 'tilt' | 'lookingAway' | 'lookingDown' | 'outOfView'
  | 'browsUp' | 'browsDown' | 'smiling' | 'lipsPursed' | 'talking'
  | 'blinkingLots' | 'handToFace' | 'restless' | 'still';

/** Plain, neutral wording. `past` is used for counts ("nodded 3 times"). */
export const CUES: Record<CueId, { label: string; past: string; emoji: string }> = {
  nodding: { label: 'Nodding', past: 'nodded', emoji: '↕️' },
  shaking: { label: 'Shaking head', past: 'shook head', emoji: '↔️' },
  tilt: { label: 'Head tilted', past: 'tilted head', emoji: '🙂' },
  lookingAway: { label: 'Looking away', past: 'looked away', emoji: '👀' },
  lookingDown: { label: 'Looking down', past: 'looked down', emoji: '⬇️' },
  outOfView: { label: 'Out of view', past: 'left the frame', emoji: '🚪' },
  browsUp: { label: 'Brows raised', past: 'raised brows', emoji: '⤴️' },
  browsDown: { label: 'Brow furrowed', past: 'furrowed brows', emoji: '⤵️' },
  smiling: { label: 'Smiling', past: 'smiled', emoji: '😊' },
  lipsPursed: { label: 'Lips pursed', past: 'pursed lips', emoji: '😗' },
  talking: { label: 'Talking', past: 'talked', emoji: '💬' },
  blinkingLots: { label: 'Frequent blinks', past: 'blinked often', emoji: '👁️' },
  handToFace: { label: 'Hand at face', past: 'touched face', emoji: '🤚' },
  restless: { label: 'Moving a lot', past: 'moved a lot', emoji: '🌀' },
  still: { label: 'Very still', past: 'went very still', emoji: '🧘' },
};

export interface CueSnapshot {
  /** Cues happening right now. */
  active: CueId[];
  /** How many separate times each cue started since the detector was created/reset. */
  counts: Partial<Record<CueId, number>>;
  /** Blinks per minute over the last ~20 s, or null if there isn't enough data yet. */
  blinkRate: number | null;
}

/** A condition that must hold for `onMs` to switch on, and be false for `offMs` to switch off. */
class Hold {
  on = false;
  private since = -1;
  constructor(private onMs: number, private offMs: number) {}
  reset() { this.on = false; this.since = -1; }
  /** Returns true when the cue has just switched on. */
  update(cond: boolean, t: number): boolean {
    if (cond === this.on) { this.since = -1; return false; }
    if (this.since < 0) this.since = t;
    if (t - this.since < (cond ? this.onMs : this.offMs)) return false;
    this.on = cond; this.since = -1;
    return cond;
  }
}

const range = (xs: number[]) => (xs.length ? Math.max(...xs) - Math.min(...xs) : 0);

export class CueDetector {
  static WINDOW_MS = 3000;
  private hist: ExpressionFrame[] = [];
  private holds: Record<CueId, Hold> = {
    nodding: new Hold(0, 700), shaking: new Hold(0, 700),
    tilt: new Hold(700, 300), lookingAway: new Hold(1200, 300), lookingDown: new Hold(1000, 300),
    outOfView: new Hold(1500, 300), browsUp: new Hold(300, 250), browsDown: new Hold(500, 300),
    smiling: new Hold(400, 300), lipsPursed: new Hold(500, 300), talking: new Hold(240, 550),
    blinkingLots: new Hold(0, 3000), handToFace: new Hold(500, 400), restless: new Hold(1500, 1000),
    still: new Hold(4000, 500),
  };
  private counts: Partial<Record<CueId, number>> = {};
  private blinks: number[] = [];
  private blink = new BlinkTracker();
  private visible: { end: number; ms: number }[] = [];
  private visibleMs = 0;
  private previous: ExpressionFrame | undefined;
  private evaluatedAt = -Infinity;
  private snapshot = EMPTY_CUES;

  update(f: ExpressionFrame): CueSnapshot {
    const t = f.t;
    if (this.previous && t <= this.previous.t) return this.snapshot;
    const delta = this.previous ? t - this.previous.t : 0;
    if (delta > 250) Object.values(this.holds).forEach(hold => hold.reset());
    if (f.faceFound && this.previous?.faceFound && delta <= 200) {
      this.visible.push({ end: t, ms: delta });
      this.visibleMs += delta;
    } else {
      this.hist = [];
    }
    this.previous = f;
    if (this.blink.update(f)) this.blinks.push(t);
    const cutoff = t - 20000;
    while (this.visible.length && this.visible[0].end <= cutoff) this.visibleMs -= this.visible.shift()!.ms;
    while (this.blinks.length && this.blinks[0] <= cutoff) this.blinks.shift();
    if (f.faceFound) this.hist.push(f);
    while (this.hist.length && t - this.hist[0].t > CueDetector.WINDOW_MS) this.hist.shift();
    // Preserve blink events at camera cadence. The longer motion windows can be evaluated less often.
    if (t - this.evaluatedAt < 55) return this.snapshot;
    this.evaluatedAt = t;
    const recent = (ms: number) => this.hist.filter(h => t - h.t <= ms);
    const face = f.faceFound;

    const shut = face && Math.min(f.blinkL, f.blinkR) > 0.45;
    const blinkRate = face && this.visibleMs >= 10000 ? Math.round(this.blinks.length * 60000 / this.visibleMs) : null;

    // Head swings over the last 1.6 s. A nod is mostly up-down; a shake mostly left-right.
    const w = recent(1600);
    const pitch = w.map(h => h.headPitch), yaw = w.map(h => h.headYaw);
    const nod = countSwings(pitch, 0.05) >= 2 && range(pitch) > range(yaw) * 1.3;
    const shake = countSwings(yaw, 0.06) >= 2 && range(yaw) > range(pitch) * 1.3;

    // Overall head movement speed (rad/s) over the last 3 s, for "moving a lot" vs "very still".
    const m = this.hist;
    let motion = 0;
    for (let i = 1; i < m.length; i++) {
      motion += Math.abs(m[i].headYaw - m[i - 1].headYaw) + Math.abs(m[i].headPitch - m[i - 1].headPitch);
    }
    const span = m.length > 1 ? (t - m[0].t) / 1000 : 0;
    motion = span ? motion / span : 0;

    const mouth = recent(1000).map(h => h.mouthOpen);
    const talking = countSwings(mouth, this.holds.talking.on ? 0.035 : 0.05) >= 2 && Math.max(0, ...mouth) > 0.075;
    const lookingDown = face && !shut && f.headPitch < (this.holds.lookingDown.on ? -0.21 : -0.28);
    const conds: Record<CueId, boolean> = {
      nodding: face && nod,
      shaking: face && shake,
      tilt: face && Math.abs(f.headRoll) > 0.25,
      lookingAway: face && !shut && f.lookingAway && !lookingDown,
      lookingDown,
      outOfView: !face,
      browsUp: face && f.browUp > (this.holds.browsUp.on ? 0.27 : 0.42) && f.browUp > f.browDown + 0.06,
      browsDown: face && f.browDown > (this.holds.browsDown.on ? 0.25 : 0.38) && f.browDown > f.browUp + 0.06,
      smiling: face && f.smile > 0.5,
      lipsPursed: face && !talking && (f.mouthPucker ?? 0) > 0.5 && f.mouthOpen < 0.12,
      talking: face && talking,
      blinkingLots: blinkRate !== null && blinkRate > (this.holds.blinkingLots.on ? 30 : 35),
      handToFace: !!f.handToFace,
      restless: face && span >= 0.6 && motion > 0.9,
      still: face && span >= 1 && motion < 0.04 && !shut,
    };

    const active: CueId[] = [];
    let counted = false;
    for (const id of Object.keys(conds) as CueId[]) {
      if (this.holds[id].update(conds[id], t)) { this.counts[id] = (this.counts[id] ?? 0) + 1; counted = true; }
      if (this.holds[id].on && (face || id === 'outOfView' || id === 'handToFace')) active.push(id);
    }
    // A nod/shake already explains the head movement, so don't also say "moving a lot".
    const shown = active.includes('nodding') || active.includes('shaking') ? active.filter(a => a !== 'restless') : active;
    if (counted || blinkRate !== this.snapshot.blinkRate || shown.join() !== this.snapshot.active.join()) {
      this.snapshot = { active: shown, counts: counted ? { ...this.counts } : this.snapshot.counts, blinkRate };
    }
    return this.snapshot;
  }
}

/** "nodded 3 times, looked away twice". Most frequent first; skips cues that are constant background. */
export function summariseCues(counts: Partial<Record<CueId, number>>, max = 4): string {
  const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
  const items = (Object.entries(counts) as [CueId, number][])
    .filter(([id, n]) => n > 0 && id !== 'talking' && id !== 'still')
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([id, n]) => `${CUES[id].past} ${times(n)}`);
  return items.length ? items.join(', ') : 'nothing notable yet';
}
