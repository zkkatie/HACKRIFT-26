// P1: record and replay expression clips. A clip is just the numbers (ExpressionFrame[]), never video,
// so it's tiny and private. Uses: demo backup if the camera fails on stage, and the "can you read the
// emotion from the pet?" test (show everyone the exact same clip).
import type { ExpressionFrame } from '../contracts';
import { load, save } from '../storage';

export interface Clip {
  id: string;
  name: string;
  createdAt: string;
  /** Frames with t relative to the clip start (ms). */
  frames: ExpressionFrame[];
}

const KEY = 'clips';
export const MAX_CLIP_MS = 20_000;

export function loadClips(): Clip[] { return load<Clip[]>(KEY, []); }
export function saveClips(clips: Clip[]): void { save(KEY, clips); }

/** Keep only what the pet needs and round numbers, so a 20 s clip stays small. */
function compact(f: ExpressionFrame, t0: number): ExpressionFrame {
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return {
    t: Math.round(f.t - t0), faceFound: f.faceFound,
    smile: r(f.smile), mouthOpen: r(f.mouthOpen), blinkL: r(f.blinkL), blinkR: r(f.blinkR),
    browUp: r(f.browUp), browDown: r(f.browDown), gazeX: r(f.gazeX), gazeY: r(f.gazeY),
    headYaw: r(f.headYaw), headPitch: r(f.headPitch), headRoll: r(f.headRoll),
    lookingAway: f.lookingAway, ...(f.gesture ? { gesture: f.gesture } : {}),
  };
}

export function makeClip(frames: ExpressionFrame[], name: string): Clip {
  const t0 = frames[0]?.t ?? 0;
  return {
    id: Math.random().toString(36).slice(2, 10),
    name,
    createdAt: new Date().toISOString(),
    frames: frames.map(f => compact(f, t0)),
  };
}

export function clipDuration(c: Clip): number {
  return c.frames.length ? c.frames[c.frames.length - 1].t : 0;
}

/** Frame to show at `elapsed` ms into the clip (nearest earlier frame). */
export function frameAt(c: Clip, elapsed: number): ExpressionFrame | undefined {
  const fs = c.frames;
  if (!fs.length) return undefined;
  let lo = 0, hi = fs.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (fs[mid].t <= elapsed) lo = mid; else hi = mid - 1;
  }
  return fs[lo];
}

export function downloadClip(c: Clip): void {
  const blob = new Blob([JSON.stringify(c)], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(blob),
    download: `${c.name.replace(/[^\w -]+/g, '').trim() || 'clip'}.json`,
  });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Parse a clip file someone shared. Returns null if it isn't one of ours. */
export function parseClip(text: string): Clip | null {
  try {
    const c = JSON.parse(text) as Clip;
    if (!Array.isArray(c.frames) || typeof c.frames[0]?.smile !== 'number') return null;
    return { ...c, id: Math.random().toString(36).slice(2, 10), name: c.name || 'Imported clip' };
  } catch {
    return null;
  }
}
