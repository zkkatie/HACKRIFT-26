// P1: non-verbal cues. Reports what the camera can actually SEE ("nodding", "looking away",
// "hand at face"), never a guessed emotion ("sad", "angry").
//
// Why: a face doesn't reliably show which emotion someone feels (Barrett et al., 2019). The same
// frown can mean concentration, confusion or a headache. So we describe behaviour and leave the
// meaning to the humans on the call, who have the context. Everything runs on-device from the same
// expression numbers the pet already uses; no video and no extra data.
import type { ExpressionFrame } from '../contracts';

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
  browsDown: { label: 'Brows lowered', past: 'lowered brows', emoji: '⤵️' },
  smiling: { label: 'Smiling', past: 'smiled', emoji: '😊' },
  lipsPursed: { label: 'Lips pursed', past: 'pursed lips', emoji: '😗' },
  talking: { label: 'Talking', past: 'talked', emoji: '💬' },
  blinkingLots: { label: 'Blinking a lot', past: 'blinked a lot', emoji: '😣' },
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
  /** Returns true when the cue has just switched on. */
  update(cond: boolean, t: number): boolean {
    if (cond === this.on) { this.since = -1; return false; }
    if (this.since < 0) this.since = t;
    if (t - this.since < (cond ? this.onMs : this.offMs)) return false;
    this.on = cond; this.since = -1;
    return cond;
  }
}

/**
 * Counts back-and-forth swings in a signal, ignoring wiggles smaller than `amp`.
 * Nodding = several swings in pitch; shaking = several swings in yaw.
 */
export function countSwings(values: number[], amp: number): number {
  if (values.length < 3) return 0;
  let swings = 0, dir = 0, extreme = values[0];
  for (const v of values) {
    if (dir === 0) {                       // waiting for the first real movement
      if (v - extreme >= amp) { dir = 1; extreme = v; } else if (extreme - v >= amp) { dir = -1; extreme = v; }
    } else if (dir === 1) {                // moving up: track the peak, a big enough drop is a swing
      if (v > extreme) extreme = v; else if (extreme - v >= amp) { swings++; dir = -1; extreme = v; }
    } else {                               // moving down: track the trough
      if (v < extreme) extreme = v; else if (v - extreme >= amp) { swings++; dir = 1; extreme = v; }
    }
  }
  return swings;
}

const range = (xs: number[]) => (xs.length ? Math.max(...xs) - Math.min(...xs) : 0);
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const std = (xs: number[]) => { const m = mean(xs); return Math.sqrt(mean(xs.map(x => (x - m) ** 2))); };

export class CueDetector {
  static WINDOW_MS = 5000;
  private hist: ExpressionFrame[] = [];
  private holds: Record<CueId, Hold> = {
    nodding: new Hold(0, 700), shaking: new Hold(0, 700),
    tilt: new Hold(700, 300), lookingAway: new Hold(1200, 300), lookingDown: new Hold(1000, 300),
    outOfView: new Hold(1500, 300), browsUp: new Hold(300, 250), browsDown: new Hold(500, 300),
    smiling: new Hold(400, 300), lipsPursed: new Hold(500, 300), talking: new Hold(600, 1200),
    blinkingLots: new Hold(0, 3000), handToFace: new Hold(500, 400), restless: new Hold(1500, 1000),
    still: new Hold(4000, 500),
  };
  private counts: Partial<Record<CueId, number>> = {};
  private blinks: number[] = [];
  private eyesShut = false;
  private firstT = -1;

  reset() { this.hist = []; this.counts = {}; this.blinks = []; this.firstT = -1; }

  update(f: ExpressionFrame): CueSnapshot {
    const t = f.t;
    if (this.firstT < 0) this.firstT = t;
    this.hist.push(f);
    while (this.hist.length && t - this.hist[0].t > CueDetector.WINDOW_MS) this.hist.shift();
    const seen = this.hist.filter(h => h.faceFound);
    const recent = (ms: number) => seen.filter(h => t - h.t <= ms);
    const face = f.faceFound;

    // Blinks: count each time both eyes go shut.
    const shut = face && (f.blinkL + f.blinkR) / 2 > 0.5;
    if (shut && !this.eyesShut) this.blinks.push(t);
    this.eyesShut = shut;
    while (this.blinks.length && t - this.blinks[0] > 20000) this.blinks.shift();
    const span = Math.min(20000, t - this.firstT);
    const blinkRate = span >= 10000 ? (this.blinks.length / span) * 60000 : null;

    // Head swings over the last 1.6 s. A nod is mostly up-down; a shake mostly left-right.
    const w = recent(1600);
    const pitch = w.map(h => h.headPitch), yaw = w.map(h => h.headYaw);
    const nod = countSwings(pitch, 0.05) >= 2 && range(pitch) > range(yaw) * 1.3;
    const shake = countSwings(yaw, 0.06) >= 2 && range(yaw) > range(pitch) * 1.3;

    // Overall head movement speed (rad/s) over the last 3 s, for "moving a lot" vs "very still".
    const m = recent(3000);
    let motion = 0;
    for (let i = 1; i < m.length; i++) {
      const dt = (m[i].t - m[i - 1].t) / 1000;
      if (dt > 0) motion += (Math.abs(m[i].headYaw - m[i - 1].headYaw) + Math.abs(m[i].headPitch - m[i - 1].headPitch)) / dt;
    }
    motion = m.length > 1 ? motion / (m.length - 1) : 0;

    const mouth = recent(1500).map(h => h.mouthOpen);
    const conds: Record<CueId, boolean> = {
      nodding: face && nod,
      shaking: face && shake,
      tilt: face && Math.abs(f.headRoll) > 0.25,
      lookingAway: face && f.lookingAway,
      lookingDown: face && f.headPitch < -0.3,
      outOfView: !face,
      browsUp: face && f.browUp > 0.5,
      browsDown: face && f.browDown > 0.45,
      smiling: face && f.smile > 0.5,
      lipsPursed: face && (f.mouthPucker ?? 0) > 0.5 && f.mouthOpen < 0.2,
      talking: face && std(mouth) > 0.06 && mean(mouth) > 0.06,
      blinkingLots: blinkRate !== null && blinkRate > 35,
      handToFace: !!f.handToFace,
      restless: face && m.length > 10 && motion > 0.9,
      still: face && m.length > 10 && motion < 0.04 && !shut,
    };

    const active: CueId[] = [];
    for (const id of Object.keys(conds) as CueId[]) {
      if (this.holds[id].update(conds[id], t)) this.counts[id] = (this.counts[id] ?? 0) + 1;
      if (this.holds[id].on) active.push(id);
    }
    // A nod/shake already explains the head movement, so don't also say "moving a lot".
    const shown = active.includes('nodding') || active.includes('shaking') ? active.filter(a => a !== 'restless') : active;
    return { active: shown, counts: { ...this.counts }, blinkRate };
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
