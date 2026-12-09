// Turns a single picture (PNG / JPG / WebP / photo of a drawing) into a one-layer DrawnRig.
// Transparent PNGs are used as-is; otherwise the background is removed by flood-filling from the edges.
// It all runs on this device.
import type { DrawnRig } from './types';

const MAX_SIDE = 1200;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Not an image we can read')); };
    img.src = url;
  });
}

/** Clears pixels connected to the border that look like the border colour. Exported for tests. */
export function removeBackground(data: Uint8ClampedArray, w: number, h: number, tolerance = 42) {
  // Background colour = median of the border pixels.
  const border: number[][] = [];
  for (let x = 0; x < w; x += 2) border.push([x, 0], [x, h - 1]);
  for (let y = 0; y < h; y += 2) border.push([0, y], [w - 1, y]);
  const ch = (c: number) => border.map(([x, y]) => data[(y * w + x) * 4 + c]).sort((a, b) => a - b)[border.length >> 1];
  const bg = [ch(0), ch(1), ch(2)];
  const near = (i: number) => Math.hypot(data[i] - bg[0], data[i + 1] - bg[1], data[i + 2] - bg[2]) < tolerance;
  const seen = new Uint8Array(w * h), stack: number[] = [];
  for (const [x, y] of border) stack.push(y * w + x);
  while (stack.length) {
    const p = stack.pop()!;
    if (seen[p]) continue;
    seen[p] = 1;
    if (!near(p * 4)) continue;
    data[p * 4 + 3] = 0;
    const x = p % w, y = (p / w) | 0;
    if (x > 0) stack.push(p - 1); if (x < w - 1) stack.push(p + 1);
    if (y > 0) stack.push(p - w); if (y < h - 1) stack.push(p + w);
  }
  // Soften the cut edge by one pixel.
  for (let p = 0; p < w * h; p++) {
    if (!data[p * 4 + 3]) continue;
    const x = p % w, y = (p / w) | 0;
    const nbrs = [x > 0 && p - 1, x < w - 1 && p + 1, y > 0 && p - w, y < h - 1 && p + w].filter(v => v !== false) as number[];
    if (nbrs.some(q => !data[q * 4 + 3])) data[p * 4 + 3] = 140;
  }
}

export async function importPicture(file: File): Promise<DrawnRig> {
  const img = await loadImage(file);
  const k = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  const id = ctx.getImageData(0, 0, w, h);
  let transparent = 0;
  for (let i = 3; i < id.data.length; i += 4 * 7) if (id.data[i] < 250) transparent++;
  if (transparent < (w * h) / 7 * 0.02) removeBackground(id.data, w, h);

  // Trim to the subject.
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  const rs: number[] = [], gs: number[] = [], bs: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (id.data[i + 3] > 8) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if ((x + y) % 23 === 0 && id.data[i + 3] > 200) { rs.push(id.data[i]); gs.push(id.data[i + 1]); bs.push(id.data[i + 2]); }
    }
  }
  if (x1 < 0) throw new Error('The picture looks empty after removing the background');
  ctx.putImageData(id, 0, 0);
  const tw = x1 - x0 + 1, th = y1 - y0 + 1;
  const out = document.createElement('canvas');
  out.width = tw; out.height = th;
  out.getContext('2d')!.drawImage(c, x0, y0, tw, th, 0, 0, tw, th);
  const med = (a: number[]) => a.sort((p, q) => p - q)[a.length >> 1] ?? 200;
  return {
    name: file.name.replace(/\.[^.]+$/, ''),
    width: w, height: h,
    parts: { body: { url: out.toDataURL('image/png'), x: x0, y: y0, w: tw, h: th } },
    extras: [],
    skin: '#' + [med(rs), med(gs), med(bs)].map(v => v.toString(16).padStart(2, '0')).join(''),
    ink: '#1f1b2b',
  };
}
