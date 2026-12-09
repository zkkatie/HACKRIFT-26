// Small helper: an SVG snippet drawn in canvas coordinates -> a DrawnLayer.
import type { DrawnLayer } from './types';

export function svgLayer(x: number, y: number, w: number, h: number, body: string): DrawnLayer {
  const r = (v: number) => Math.round(v * 10) / 10;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r(x)} ${r(y)} ${r(w)} ${r(h)}" width="${r(w)}" height="${r(h)}">${body}</svg>`;
  return { url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, x, y, w, h };
}
