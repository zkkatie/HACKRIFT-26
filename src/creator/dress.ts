// Puts studio options (hair, eyes, brows, mouth, facial hair, blush, glasses, hat) onto an uploaded drawing.
// The studio draws everything around a standard head; we find the drawing's face (from its eyes, or an
// estimate from its outline) and scale/move those layers onto it. The drawing's own art is never changed.
import type { DrawnLayer, DrawnRig, Part } from '../drawn/types';
import { center } from '../drawn/rigMath';
import { fillMissing } from '../drawn/fillMissing';
import { DEFAULT_CREATOR, sanitizeCreator, type CreatorConfig } from './creatorConfig';
import { generateRig } from './generate';
import { fitBeard, fitHair, fitHat } from './fitHair';
import type { HeadShape } from './headShape';

/** Options that can be put on a drawing. Body shape and outfit stay as drawn. */
export type DrawingEdits = Partial<Pick<CreatorConfig,
  'hair' | 'hairColor' | 'eyes' | 'eyeColor' | 'lashes' | 'brows' | 'mouth' | 'facialHair' | 'blush' | 'blushColor' | 'glasses' | 'hat' | 'hatColor'>>;
export const DRAWING_KEYS = ['hair', 'hairColor', 'eyes', 'eyeColor', 'lashes', 'brows', 'mouth', 'facialHair', 'blush', 'blushColor', 'glasses', 'hat', 'hatColor'] as const;

// Where the standard (round) studio head puts things.
const REF = { cx: 500, eyeY: 372, gap: 180 };

/** The drawing's face: centre x, eye line, and scale relative to the studio head. */
export function faceFrame(rig: DrawnRig) {
  const le = rig.parts.lEyeWhite ?? rig.parts.lPupil, re = rig.parts.rEyeWhite ?? rig.parts.rPupil;
  if (le && re) {
    const L = center(le), R = center(re);
    return { cx: (L.x + R.x) / 2, eyeY: (L.y + R.y) / 2, s: Math.max(0.05, (R.x - L.x) / REF.gap) };
  }
  // No eyes: guess from the outline (a head is usually the upper part of a character).
  const b = rig.parts.body ?? rig.parts.pants ?? rig.extras[0] ?? { x: 0, y: 0, w: rig.width, h: rig.height, url: '' };
  return { cx: b.x + b.w / 2, eyeY: b.y + b.h * 0.3, s: Math.max(0.05, (b.w * 0.3) / REF.gap) };
}

const headOf = (rig: DrawnRig): HeadShape | null => {
  const h = rig.head as HeadShape | undefined;
  return h && Array.isArray(h.rows) && h.rows.length > 3 ? h : null;
};

/** Area around the drawing's head, for library thumbnails. */
export function headCrop(rig: DrawnRig) {
  const h = headOf(rig);
  if (h) {
    const l = Math.min(...h.rows.map(r => r.l)), r = Math.max(...h.rows.map(q => q.r));
    const top = h.top - h.gap * 0.6, bottom = h.chinY + h.gap * 0.3;
    const side = Math.max(r - l + h.gap * 0.8, bottom - top);
    return { x: (l + r) / 2 - side / 2, y: top + (bottom - top) / 2 - side / 2, w: side, h: side };
  }
  const f = faceFrame(rig), side = 640 * f.s;
  return { x: f.cx - side / 2, y: f.eyeY - side * 0.62, w: side, h: side };
}

export function sanitizeEdits(x: unknown): DrawingEdits {
  if (!x || typeof x !== 'object') return {};
  const full = sanitizeCreator({ ...DEFAULT_CREATOR, ...(x as object) })!;
  const out: DrawingEdits = {};
  for (const k of DRAWING_KEYS) if (k in (x as object)) (out as Record<string, unknown>)[k] = full[k];
  return out;
}

export function dressDrawing(base: DrawnRig, edits: DrawingEdits | undefined): DrawnRig {
  if (!edits || !Object.keys(edits).length) return base;
  const gen = generateRig({ ...DEFAULT_CREATOR, face: 'round', ...edits, skin: base.skin });
  const f = faceFrame(base);
  const fit = (l: DrawnLayer): DrawnLayer => ({ ...l, x: f.cx + (l.x - REF.cx) * f.s, y: f.eyeY + (l.y - REF.eyeY) * f.s, w: l.w * f.s, h: l.h * f.s });
  const parts = { ...base.parts };
  const take = (...ps: Part[]) => ps.forEach(p => { if (gen.parts[p]) parts[p] = fit(gen.parts[p]!); else delete parts[p]; });

  const head = headOf(base);
  const hairColor = edits.hairColor ?? DEFAULT_CREATOR.hairColor;
  if (edits.hair !== undefined) {
    if (head) {
      // Built along the drawing's real head outline.
      const fitted = fitHair(head, edits.hair, hairColor);
      for (const k of ['hairFront', 'hairBack'] as const) { if (fitted[k]) parts[k] = fitted[k]; else delete parts[k]; }
    } else take('hairBack', 'hairFront');
  }
  if (edits.eyes !== undefined || edits.eyeColor !== undefined || edits.lashes !== undefined) take('lEyeWhite', 'rEyeWhite', 'lPupil', 'rPupil');
  if (edits.brows !== undefined) take('lBrow', 'rBrow');
  if (edits.mouth !== undefined) { take('smile', 'frown'); delete parts.mouth; }
  if (edits.blush !== undefined || edits.blushColor !== undefined) take('blush');
  if (edits.glasses !== undefined) take('glasses');
  if (edits.hat !== undefined) {
    if (head) { const hat = fitHat(head, edits.hat, edits.hatColor ?? DEFAULT_CREATOR.hatColor); if (hat) parts.hat = hat; else delete parts.hat; }
    else take('hat');
  }
  const beard = edits.facialHair === undefined ? []
    : head ? [fitBeard(head, edits.facialHair, edits.hair === 'bald' ? '#3d2a1f' : hairColor, base.skin)].filter((l): l is DrawnLayer => !!l)
    : gen.extras.map(fit);
  const extras = [...base.extras, ...beard];

  return fillMissing({
    ...base, parts, extras,
    blushRest: edits.blush !== undefined ? gen.blushRest : base.blushRest,
  });
}
