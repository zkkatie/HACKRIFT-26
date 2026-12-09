// The outline of an uploaded drawing's head, so hair, hats and beards can follow its real shape
// (pointy, tall, wide, lopsided…) instead of assuming a round head.
import type { DrawnRig } from '../drawn/types';
import { center } from '../drawn/rigMath';

export interface HeadShape {
  top: number;                                  // y of the highest point of the head
  apexX: number;                                // x of that point
  rows: { y: number; l: number; r: number }[];  // left/right edge of the head at each height (top → chin)
  eyeY: number; gap: number; cx: number;        // eye line, distance between the eyes, face centre
  hairline: number;                             // where a fringe should stop (above the brows)
  mouthY: number; chinY: number;
}

/** Left/right edge at height y (linear between measured rows). */
export function edgesAt(h: HeadShape, y: number): { l: number; r: number } {
  const rows = h.rows;
  if (y <= rows[0].y) return rows[0];
  for (let i = 1; i < rows.length; i++) {
    if (y <= rows[i].y) {
      const a = rows[i - 1], b = rows[i], t = (y - a.y) / Math.max(1e-6, b.y - a.y);
      return { l: a.l + (b.l - a.l) * t, r: a.r + (b.r - a.r) * t };
    }
  }
  return rows[rows.length - 1];
}

/** Face landmarks from the rig's layers, with estimates when parts are missing. */
function landmarks(rig: DrawnRig, bodyTop: number, bodyH: number, bodyCx: number, bodyW: number) {
  const p = rig.parts;
  const le = p.lEyeWhite ?? p.lPupil, re = p.rEyeWhite ?? p.rPupil;
  const eyeY = le && re ? (center(le).y + center(re).y) / 2 : bodyTop + bodyH * 0.28;
  const gap = le && re ? Math.max(8, center(re).x - center(le).x) : bodyW * 0.3;
  const cx = le && re ? (center(le).x + center(re).x) / 2 : bodyCx;
  const eyeTop = le && re ? Math.min(le.y, re.y) : eyeY - gap * 0.3;
  const browTop = p.lBrow && p.rBrow ? Math.min(p.lBrow.y, p.rBrow.y) : eyeTop - gap * 0.3;
  const mouth = p.mouth ?? p.frown ?? p.smile;
  const mouthY = mouth ? center(mouth).y : eyeY + gap * 0.85;
  return { eyeY, gap, cx, hairlineRaw: Math.min(browTop - gap * 0.12, eyeTop - gap * 0.3), mouthY };
}

/** Pure part: turn an alpha mask of the body into a head outline. Exported for tests. */
export function outlineFromMask(
  alpha: (x: number, y: number) => boolean, w: number, h: number,
  toCanvas: (x: number, y: number) => { x: number; y: number }, fromCanvasY: (y: number) => number,
  lm: { eyeY: number; gap: number; cx: number; hairlineRaw: number; mouthY: number },
): HeadShape | null {
  // Topmost opaque row near the face (ignore raised arms far to the side).
  const cxM = Math.round(((lm.cx - toCanvas(0, 0).x) / (toCanvas(1, 0).x - toCanvas(0, 0).x)));
  const reach = Math.round(lm.gap * 2.2 / Math.max(1e-6, toCanvas(1, 0).x - toCanvas(0, 0).x));
  let topRow = -1, apex = cxM;
  outer: for (let y = 0; y < h; y++) for (let x = Math.max(0, cxM - reach); x <= Math.min(w - 1, cxM + reach); x++) if (alpha(x, y)) { topRow = y; apex = x; break outer; }
  if (topRow < 0) return null;
  const chinCanvas = lm.mouthY + lm.gap * 0.55;
  const lastRow = Math.min(h - 1, Math.round(fromCanvasY(chinCanvas)));
  const rows: HeadShape['rows'] = [];
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const y = Math.round(topRow + ((lastRow - topRow) * i) / steps);
    // Walk outwards from the face centre so a gap (e.g. between arm and head) stops the edge.
    let l = -1, r = -1;
    const start = alpha(cxM, y) ? cxM : -1;
    if (start >= 0) {
      l = r = start;
      while (l > 0 && alpha(l - 1, y)) l--;
      while (r < w - 1 && alpha(r + 1, y)) r++;
    } else {
      for (let x = Math.max(0, cxM - reach); x <= Math.min(w - 1, cxM + reach); x++) if (alpha(x, y)) { if (l < 0) l = x; r = x; }
    }
    if (l < 0) continue;
    const a = toCanvas(l, y), b = toCanvas(r + 1, y);
    rows.push({ y: a.y, l: a.x, r: b.x });
  }
  if (rows.length < 4) return null;
  // Below the eyes, arms/shoulders can widen the outline: don't let the head grow wider than near the eyes.
  const atEyes = rows.reduce((best, row) => (Math.abs(row.y - lm.eyeY) < Math.abs(best.y - lm.eyeY) ? row : best), rows[0]);
  const maxHalf = Math.max(atEyes.r - lm.cx, lm.cx - atEyes.l) * 1.08;
  for (const row of rows) if (row.y > lm.eyeY) { row.l = Math.max(row.l, lm.cx - maxHalf); row.r = Math.min(row.r, lm.cx + maxHalf); }
  // Smooth the edges a little.
  const sm = rows.map((row, i) => {
    const n = rows.slice(Math.max(0, i - 1), i + 2);
    return { y: row.y, l: n.reduce((s, q) => s + q.l, 0) / n.length, r: n.reduce((s, q) => s + q.r, 0) / n.length };
  });
  const top = sm[0].y;
  const hairline = Math.max(top + (lm.eyeY - top) * 0.25, Math.min(lm.hairlineRaw, lm.eyeY - lm.gap * 0.35));
  return {
    top, apexX: toCanvas(apex, topRow).x, rows: sm, eyeY: lm.eyeY, gap: lm.gap, cx: lm.cx, hairline,
    mouthY: lm.mouthY, chinY: Math.min(chinCanvas, sm[sm.length - 1].y),
  };
}

/** Measures the head outline from the body layer's pixels (browser only). */
export async function measureHead(rig: DrawnRig): Promise<HeadShape | null> {
  const body = rig.parts.body ?? rig.parts.pants;
  if (!body || typeof document === 'undefined') return null;
  try {
    const img = new Image();
    img.src = body.url;
    await img.decode();
    const k = Math.min(1, 500 / Math.max(body.w, body.h));
    const w = Math.max(2, Math.round(body.w * k)), h = Math.max(2, Math.round(body.h * k));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    const lm = landmarks(rig, body.y, body.h, body.x + body.w / 2, body.w);
    return outlineFromMask(
      (x, y) => data[(y * w + x) * 4 + 3] > 100, w, h,
      (x, y) => ({ x: body.x + x / k, y: body.y + y / k }), y => (y - body.y) * k, lm,
    );
  } catch {
    return null;
  }
}
