// Turns a layered PSD (Photoshop / Procreate export) into a DrawnRig, entirely in the browser.
// Nothing is uploaded: the file is read locally and the result is stored in IndexedDB on this device.
import type { Layer, Psd } from 'ag-psd';
import { normalizeName, partFor, type DrawnLayer, type DrawnRig, type Part } from './types';
import { fillMissing } from './fillMissing';

const MAX_SIDE = 1400; // downscale big canvases so the rig stays fast on older laptops

interface Found { name: string; canvas: HTMLCanvasElement; left: number; top: number }

function flatten(layers: Layer[] | undefined, out: Found[] = []): Found[] {
  for (const l of layers ?? []) {
    if (l.hidden) continue;
    if (l.children) flatten(l.children, out);
    else if (l.canvas) out.push({ name: l.name ?? '', canvas: l.canvas as HTMLCanvasElement, left: l.left ?? 0, top: l.top ?? 0 });
  }
  return out;
}

/** Crop to visible pixels. Returns null for empty layers. */
function trim(f: Found, scale: number) {
  const { canvas } = f;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let x0 = width, y0 = height, x1 = -1, y1 = -1, opaque = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3] > 8) {
      opaque++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(w * scale)); out.height = Math.max(1, Math.round(h * scale));
  out.getContext('2d')!.drawImage(canvas, x0, y0, w, h, 0, 0, out.width, out.height);
  const layer: DrawnLayer = {
    url: out.toDataURL('image/png'),
    x: (f.left + x0) * scale, y: (f.top + y0) * scale, w: w * scale, h: h * scale,
  };
  return { layer, opaque, data, width };
}

/** Typical colour of the body, used to paint generated eyelids. */
function sampleSkin(data: Uint8ClampedArray): string {
  const rs: number[] = [], gs: number[] = [], bs: number[] = [];
  for (let i = 0; i < data.length; i += 4 * 97) if (data[i + 3] > 200) { rs.push(data[i]); gs.push(data[i + 1]); bs.push(data[i + 2]); }
  const med = (a: number[]) => a.sort((p, q) => p - q)[a.length >> 1] ?? 200;
  return '#' + [med(rs), med(gs), med(bs)].map(v => v.toString(16).padStart(2, '0')).join('');
}

export interface ImportReport { rig: DrawnRig; matched: string[]; missing: Part[]; ignored: string[]; generated?: Part[] }

export async function importPsd(file: File): Promise<ImportReport> {
  const { readPsd } = await import('ag-psd'); // only downloaded when someone imports a drawing
  const psd: Psd = readPsd(await file.arrayBuffer(), { skipThumbnail: true, skipCompositeImageData: true });
  const scale = Math.min(1, MAX_SIDE / Math.max(psd.width, psd.height));
  const parts: DrawnRig['parts'] = {};
  const extras: DrawnLayer[] = [];
  const matched: string[] = [], ignored: string[] = [];
  let skin = '#f3d9c6';

  for (const f of flatten(psd.children)) {
    if (normalizeName(f.name) === 'background') { ignored.push(f.name); continue; }
    const t = trim(f, scale);
    if (!t) { ignored.push(f.name); continue; }
    if (t.opaque > psd.width * psd.height * 0.85) { ignored.push(f.name); continue; } // a filled background
    const part = partFor(f.name);
    if (part && !parts[part]) {
      parts[part] = t.layer; matched.push(`${f.name.trim()} → ${part}`);
      if (part === 'body') skin = sampleSkin(t.data);
    } else extras.push(t.layer);
  }

  const needed: Part[] = ['body', 'lEyeWhite', 'rEyeWhite'];
  const rig = fillMissing({ name: file.name.replace(/\.psd$/i, ''), width: psd.width * scale, height: psd.height * scale, parts, extras, skin, ink: '#1f1b2b' });
  return { rig, matched, ignored, missing: needed.filter(p => !parts[p]), generated: rig.generated };
}
