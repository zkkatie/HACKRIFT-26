// Hair, hats and facial hair built along a drawing's real head outline (see headShape.ts).
// Every style is drawn from the outline itself, so it fits pointy, tall, wide or lopsided heads.
import type { DrawnLayer } from '../drawn/types';
import { svgLayer } from '../drawn/svgLayer';
import { edgesAt, type HeadShape } from './headShape';
import type { CreatorConfig } from './creatorConfig';

type P = [number, number];

const mix = (hex: string, to: string, t: number) => {
  const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('');
};
const dark = (c: string, t = 0.3) => mix(c, '#1a1420', t);
const light = (c: string, t = 0.22) => mix(c, '#ffffff', t);
const f1 = (n: number) => Math.round(n * 10) / 10;

/** Smooth closed/open path through points (Catmull-Rom → cubic Béziers). */
function smooth(pts: P[], close = true): string {
  if (pts.length < 2) return '';
  const n = pts.length, at = (i: number) => pts[close ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  let d = `M ${f1(pts[0][0])} ${f1(pts[0][1])}`;
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const c1: P = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: P = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${f1(c1[0])} ${f1(c1[1])} ${f1(c2[0])} ${f1(c2[1])} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return d + (close ? ' Z' : '');
}

/** The outline from (left, y) up over the top and down to (right, y), pushed outwards by `o`. */
function crown(h: HeadShape, y: number, o: number, steps = 18): P[] {
  const yy = Math.max(h.top, y);
  const left: P[] = [], right: P[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, ry = yy + (h.top - yy) * t; // from y up to the top
    const e = edgesAt(h, ry);
    left.push([e.l - o, ry]);
    right.unshift([e.r + o, ry]);
  }
  const apex: P = [h.apexX, h.top - o];
  return [...left, apex, ...right];
}

/** Points spaced along a polyline. */
function along(pts: P[], spacing: number): P[] {
  const out: P[] = [pts[0]];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], len = Math.hypot(bx - ax, by - ay);
    let d = spacing - carry;
    while (d <= len) { out.push([ax + ((bx - ax) * d) / len, ay + ((by - ay) * d) / len]); d += spacing; }
    carry = len - (d - spacing);
  }
  return out;
}

function bbox(pts: P[], pad: number) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
  return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y };
}
const layer = (pts: P[], pad: number, art: string): DrawnLayer => { const b = bbox(pts, pad); return svgLayer(b.x, b.y, b.w, b.h, art); };

export interface Fitted { hairFront?: DrawnLayer; hairBack?: DrawnLayer; hat?: DrawnLayer; beard?: DrawnLayer }

export function fitHair(h: HeadShape, style: CreatorConfig['hair'], color: string): Fitted {
  const g = h.gap, o = g * 0.06, hl = h.hairline;
  const hd = dark(color), hi = light(color);
  const fill = `fill="${color}" stroke="${hd}" stroke-width="${f1(g * 0.025)}" stroke-opacity=".35" stroke-linejoin="round"`;
  const at = edgesAt(h, hl);
  const capPts = crown(h, hl, o);
  const sheenPts = crown(h, h.top + (hl - h.top) * 0.35, -g * 0.12, 6).slice(2, 9);
  const sheen = sheenPts.length > 2 ? `<path d="${smooth(sheenPts, false)}" stroke="${hi}" stroke-width="${f1(g * 0.06)}" fill="none" stroke-linecap="round" opacity=".6"/>` : '';

  // Fringe: soft strands hanging along the hairline.
  const fringe = (n: number, depth: number): P[] => {
    const pts: P[] = [];
    const xl = at.l - o, xr = at.r + o;
    for (let i = 0; i <= n * 2; i++) {
      const x = xr - ((xr - xl) * i) / (n * 2);
      pts.push([x, hl + (i % 2 ? depth : 0)]);
    }
    return pts;
  };
  const sides = (toY: number, inset: number): { l: P[]; r: P[] } => {
    const l: P[] = [], r: P[] = [];
    for (let i = 0; i <= 10; i++) {
      const y = hl + ((toY - hl) * i) / 10, e = edgesAt(h, Math.min(y, h.chinY));
      l.push([e.l - o * 2, y]); r.push([e.r + o * 2, y]);
    }
    const innerL = Math.max(at.l + inset, h.cx - g * 0.95), innerR = Math.min(at.r - inset, h.cx + g * 0.95);
    return { l: [...l.reverse(), [innerL, toY], [innerL, hl + g * 0.12]], r: [[innerR, hl + g * 0.12], [innerR, toY], ...r] };
  };

  let front = '', back = '', all: P[] = capPts;
  switch (style) {
    case 'short': {
      const pts = [...capPts, ...fringe(4, g * 0.2)];
      front = `<path d="${smooth(pts)}" ${fill}/>${sheen}`; all = pts; break;
    }
    case 'sidepart': {
      const pts = [...capPts, [at.r + o, hl - g * 0.15] as P, [h.cx + g * 0.2, hl - g * 0.05] as P, [at.l - o + g * 0.15, hl + g * 0.3] as P];
      front = `<path d="${smooth(pts)}" ${fill}/><path d="${smooth([[h.apexX + g * 0.25, h.top + g * 0.1], [h.cx, hl - g * 0.02], [at.l + g * 0.1, hl + g * 0.22]], false)}" stroke="${hd}" stroke-width="${f1(g * 0.03)}" fill="none" opacity=".6"/>${sheen}`;
      all = pts; break;
    }
    case 'bob': case 'long': {
      // A frame of hair around the face: bangs across the forehead, sides falling to the chin (bob) or shoulders (long).
      const toY = style === 'bob' ? h.chinY : h.chinY + g * 0.9;
      const bangs = hl + g * 0.1;
      const atB = edgesAt(h, bangs);
      const innerL = Math.max(atB.l + g * 0.1, h.cx - g * 0.9), innerR = Math.min(atB.r - g * 0.1, h.cx + g * 0.9);
      const outer = (side: 'l' | 'r', fromY: number, to: number): P[] => Array.from({ length: 11 }, (_, i) => {
        const y = fromY + ((to - fromY) * i) / 10, e = edgesAt(h, Math.min(y, h.chinY));
        return [side === 'l' ? e.l - o * 2 : e.r + o * 2, y] as P;
      });
      const pts: P[] = [
        [innerL, bangs], [innerL, toY],                       // down the left inner edge
        ...outer('l', toY, hl).slice(0, -1),                  // up the left outside
        ...crown(h, hl, o * 2),                               // over the top
        ...outer('r', hl, toY).slice(1),                      // down the right outside
        [innerR, toY], [innerR, bangs],                       // up the right inner edge
      ];
      front = `<path d="M ${pts.map(p => `${f1(p[0])} ${f1(p[1])}`).join(' L ')} Z" ${fill}/>${sheen}`;
      const backPts = [...crown(h, toY, o * 3), [h.cx + g * 0.6, toY + g * 0.1] as P, [h.cx - g * 0.6, toY + g * 0.1] as P];
      back = `<path d="${smooth(backPts)}" fill="${hd}"/>`;
      all = [...pts, ...backPts]; break;
    }
    case 'bun': case 'buzz': {
      const pts = [...capPts, [h.cx + (at.r - h.cx) * 0.4, hl - g * 0.06] as P, [h.cx, hl - g * 0.02] as P, [h.cx - (h.cx - at.l) * 0.4, hl - g * 0.06] as P];
      front = `<path d="${smooth(pts)}" ${fill} ${style === 'buzz' ? 'opacity=".88"' : ''}/>${style === 'bun' ? '' : ''}${sheen}`;
      if (style === 'bun') {
        const r = g * 0.42, bx = h.apexX, by = h.top - r * 0.55;
        front = `<circle cx="${f1(bx)}" cy="${f1(by)}" r="${f1(r)}" ${fill}/><path d="M ${f1(bx - r * 0.5)} ${f1(by - r * 0.2)} Q ${f1(bx)} ${f1(by - r * 0.7)} ${f1(bx + r * 0.5)} ${f1(by - r * 0.2)}" stroke="${hi}" stroke-width="${f1(g * 0.05)}" fill="none" stroke-linecap="round" opacity=".7"/>` + front;
        all = [...pts, [bx - r, by - r], [bx + r, by + r]];
      } else all = pts;
      break;
    }
    case 'ponytail': {
      const pts = [...capPts, ...fringe(3, g * 0.16)];
      const e = edgesAt(h, h.top + (hl - h.top) * 0.3);
      const tail: P[] = [[e.r - g * 0.05, h.top + (hl - h.top) * 0.25], [e.r + g * 0.55, h.top + (hl - h.top) * 0.4], [e.r + g * 0.6, h.eyeY + g * 0.6], [e.r + g * 0.2, h.eyeY + g * 1.1], [e.r + g * 0.25, h.eyeY], [e.r, hl]];
      back = `<path d="${smooth(tail)}" ${fill}/>`;
      front = `<path d="${smooth(pts)}" ${fill}/><circle cx="${f1(e.r + g * 0.02)}" cy="${f1(h.top + (hl - h.top) * 0.3)}" r="${f1(g * 0.09)}" fill="#e86f8f"/>${sheen}`;
      all = [...pts, ...tail]; break;
    }
    case 'curly': case 'afro': {
      const big = style === 'afro';
      const ring = crown(h, big ? h.eyeY + g * 0.4 : hl + g * 0.1, big ? g * 0.32 : g * 0.08, 24);
      const r = big ? g * 0.3 : g * 0.17;
      const dots = along(ring, r * 1.25);
      const cap = [...capPts, [h.cx, hl] as P];
      if (big) back = `<path d="${smooth(ring)}" fill="${color}"/>` + dots.map((p, i) => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(r * (0.9 + (i % 3) * 0.08))}" fill="${color}" stroke="${hd}" stroke-width="${f1(g * 0.02)}" stroke-opacity=".3"/>`).join('');
      const fr = along(crown(h, hl + g * 0.05, g * 0.02, 20), g * 0.2);
      front = `<path d="${smooth(cap)}" fill="${color}"/>` + (big ? fr : dots).map((p, i) => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1((big ? g * 0.13 : r) * (0.9 + (i % 3) * 0.08))}" fill="${color}" stroke="${hd}" stroke-width="${f1(g * 0.02)}" stroke-opacity=".3"/>`).join('');
      all = [...ring, ...dots.map(([x, y]) => [x - r, y - r] as P), ...dots.map(([x, y]) => [x + r, y + r] as P)]; break;
    }
    case 'braids': {
      const pts = [...capPts, [h.cx, hl - g * 0.04] as P];
      const braid = (x: number) => Array.from({ length: 6 }, (_, i) => `<ellipse cx="${f1(x)}" cy="${f1(hl + g * 0.15 + i * g * 0.26)}" rx="${f1(g * 0.15)}" ry="${f1(g * 0.16)}" fill="${i % 2 ? color : hi}" stroke="${hd}" stroke-width="${f1(g * 0.02)}" stroke-opacity=".35"/>`).join('');
      const xl = at.l - g * 0.05, xr = at.r + g * 0.05;
      front = `<path d="${smooth(pts)}" ${fill}/><path d="M ${f1(h.apexX)} ${f1(h.top)} L ${f1(h.cx)} ${f1(hl)}" stroke="${hd}" stroke-width="${f1(g * 0.025)}" opacity=".5"/>${braid(xl)}${braid(xr)}${sheen}`;
      all = [...pts, [xl - g * 0.2, hl + g * 1.8], [xr + g * 0.2, hl + g * 1.8]]; break;
    }
    case 'spiky': {
      const base = crown(h, hl, o, 24);
      const spikes: P[] = [];
      const pts = along(base, g * 0.28);
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
        const mx = (ax + bx) / 2, my = (ay + by) / 2, nx = by - ay, ny = -(bx - ax), len = Math.hypot(nx, ny) || 1;
        // Outward normal: away from the face centre.
        const dir = ((mx - h.cx) * nx + (my - h.eyeY) * ny) > 0 ? 1 : -1;
        spikes.push([ax, ay], [mx + (dir * nx / len) * g * 0.35, my + (dir * ny / len) * g * 0.35]);
      }
      spikes.push(pts[pts.length - 1]);
      const shape = [...spikes, ...fringe(3, g * 0.18)];
      front = `<path d="M ${shape.map(p => `${f1(p[0])} ${f1(p[1])}`).join(' L ')} Z" ${fill}/>`;
      all = shape; break;
    }
    case 'bald': {
      const e = edgesAt(h, h.eyeY - g * 0.1);
      const tuft = (x: number, s: number) => `<path d="M ${f1(x)} ${f1(h.eyeY + g * 0.1)} Q ${f1(x - s * g * 0.12)} ${f1(h.eyeY - g * 0.25)} ${f1(x + s * g * 0.08)} ${f1(h.eyeY - g * 0.45)}" stroke="${color}" stroke-width="${f1(g * 0.12)}" fill="none" stroke-linecap="round" opacity=".9"/>`;
      front = tuft(e.l + g * 0.02, -1) + tuft(e.r - g * 0.02, 1);
      all = [[e.l - g * 0.2, h.eyeY - g * 0.6], [e.r + g * 0.2, h.eyeY + g * 0.2]]; break;
    }
  }
  const pad = g * 0.2;
  return {
    hairFront: front ? layer(all, pad, front) : undefined,
    hairBack: back ? layer(all, pad, back) : undefined,
  };
}

export function fitHat(h: HeadShape, hat: CreatorConfig['hat'], color: string): DrawnLayer | undefined {
  if (hat === 'none') return undefined;
  const g = h.gap, kd = dark(color, 0.25);
  const band = h.top + (h.hairline - h.top) * 0.72;
  const dome = crown(h, band, g * 0.08, 20);
  const e = edgesAt(h, band);
  if (hat === 'beanie') {
    const bandH = g * 0.24, ribs = Math.max(6, Math.round((e.r - e.l) / (g * 0.12)));
    const art = `<path d="${smooth([...dome, [h.cx, band] as P])}" fill="${color}" stroke="${kd}" stroke-width="${f1(g * 0.03)}"/>
      <rect x="${f1(e.l - g * 0.12)}" y="${f1(band - bandH / 2)}" width="${f1(e.r - e.l + g * 0.24)}" height="${f1(bandH)}" rx="${f1(bandH / 2)}" fill="${kd}"/>
      ${Array.from({ length: ribs }, (_, i) => { const x = e.l - g * 0.05 + ((e.r - e.l + g * 0.1) * (i + 0.5)) / ribs; return `<path d="M ${f1(x)} ${f1(band - bandH * 0.35)} L ${f1(x)} ${f1(band + bandH * 0.35)}" stroke="${color}" stroke-width="${f1(g * 0.03)}"/>`; }).join('')}
      <circle cx="${f1(h.apexX)}" cy="${f1(h.top - g * 0.2)}" r="${f1(g * 0.17)}" fill="${light(color, 0.4)}" stroke="${kd}" stroke-width="${f1(g * 0.025)}"/>`;
    return layer([...dome, [e.l - g * 0.2, band + bandH], [e.r + g * 0.2, band + bandH], [h.apexX, h.top - g * 0.45]], g * 0.1, art);
  }
  const brim: P[] = [[e.r - g * 0.1, band - g * 0.05], [e.r + g * 0.75, band + g * 0.08], [e.r + g * 0.6, band + g * 0.2], [h.cx, band + g * 0.12]];
  const art = `<path d="${smooth([...dome, [h.cx, band] as P])}" fill="${color}" stroke="${kd}" stroke-width="${f1(g * 0.03)}"/>
    <path d="${smooth(brim)}" fill="${kd}"/><circle cx="${f1(h.apexX)}" cy="${f1(h.top)}" r="${f1(g * 0.05)}" fill="${kd}"/>`;
  return layer([...dome, ...brim], g * 0.1, art);
}

export function fitBeard(h: HeadShape, kind: CreatorConfig['facialHair'], color: string, skin: string): DrawnLayer | undefined {
  if (kind === 'none') return undefined;
  const g = h.gap, my = h.mouthY, chin = Math.max(h.chinY, my + g * 0.3), fd = dark(color, 0.2);
  const from = h.eyeY + g * 0.35;
  const left: P[] = [], right: P[] = [];
  for (let i = 0; i <= 10; i++) {
    const y = from + ((chin - from) * i) / 10, e = edgesAt(h, y);
    left.push([e.l + g * 0.02, y]); right.unshift([e.r - g * 0.02, y]);
  }
  const jaw: P[] = [...left, [h.cx, chin + g * 0.22], ...right,
    [h.cx + g * 0.28, my - g * 0.02], [h.cx, my - g * 0.16], [h.cx - g * 0.28, my - g * 0.02]];
  const stache: P[] = [[h.cx - g * 0.36, my - g * 0.02], [h.cx - g * 0.16, my - g * 0.2], [h.cx, my - g * 0.1], [h.cx + g * 0.16, my - g * 0.2], [h.cx + g * 0.36, my - g * 0.02], [h.cx, my - g * 0.05]];
  const goatee: P[] = [[h.cx - g * 0.2, my + g * 0.12], [h.cx, my + g * 0.08], [h.cx + g * 0.2, my + g * 0.12], [h.cx + g * 0.12, chin + g * 0.12], [h.cx, chin + g * 0.18], [h.cx - g * 0.12, chin + g * 0.12]];
  const art = {
    beard: `<path d="${smooth(jaw)}" fill="${color}"/><path d="${smooth(stache)}" fill="${fd}"/>`,
    stubble: `<path d="${smooth(jaw)}" fill="${dark(skin, 0.3)}" opacity=".3"/>` + along(jaw.slice(0, 22), g * 0.07).map(p => `<circle cx="${f1(p[0] + (h.cx - p[0]) * 0.1)}" cy="${f1(p[1])}" r="${f1(g * 0.018)}" fill="${fd}" opacity=".4"/>`).join(''),
    goatee: `<path d="${smooth(goatee)}" fill="${color}"/><path d="${smooth(stache)}" fill="${color}"/>`,
    mustache: `<path d="${smooth(stache)}" fill="${color}"/>`,
  }[kind];
  return layer(jaw, g * 0.1, art);
}
