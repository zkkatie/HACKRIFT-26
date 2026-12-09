// Draws an original chibi avatar (big round head, little bean body, stubby limbs, soft outline-free shapes)
// from a CreatorConfig, as the same layers a hand-drawn PSD uses. So it gets the same rig:
// blink, gaze, brows, smile/frown, blush, anger, tears, waving, and 3D.
import type { DrawnLayer, DrawnRig } from '../drawn/types';
import { fillMissing } from '../drawn/fillMissing';
import { svgLayer as L } from '../drawn/svgLayer';
import type { CreatorConfig } from './creatorConfig';
import { generateAnimal } from './animals';

const HX = 500, HY = 330;
// Chibi heads: wide and round. [half-width, half-height]
const FACE = { round: [250, 236], oval: [228, 254], square: [246, 234], heart: [252, 244] } as const;
// Bean bodies: [width, extra belly roundness]
const BODY = { slim: [196, 0], average: [228, 10], round: [268, 40], broad: [262, 0] } as const;

const mix = (hex: string, to: string, t: number) => {
  const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('');
};
const dark = (c: string, t = 0.25) => mix(c, '#1a1420', t);
const light = (c: string, t = 0.25) => mix(c, '#ffffff', t);

/** Cubic arc from (x0,y0) to (x1,y0) whose midpoint reaches y = peak (a dome over the head). */
const dome = (x0: number, x1: number, y0: number, peak: number, spread = 0.1) => {
  const yc = (peak - 0.25 * y0) / 0.75, w = x1 - x0;
  return `C ${x0 - w * spread} ${yc} ${x1 + w * spread} ${yc} ${x1} ${y0}`;
};

function facePath(shape: CreatorConfig['face'], rx: number, ry: number) {
  const T = HY - ry, B = HY + ry, R = HX + rx, Lx = HX - rx;
  const [a, b, c, d] = shape === 'square' ? [rx * 0.8, ry * 0.76, ry * 0.78, rx * 0.74]
    : shape === 'heart' ? [rx * 0.62, ry * 0.6, ry * 0.36, rx * 0.34]
    : shape === 'oval' ? [rx * 0.56, ry * 0.56, ry * 0.58, rx * 0.5]
    : [rx * 0.58, ry * 0.58, ry * 0.6, rx * 0.6];
  return `M ${HX} ${T} C ${HX + a} ${T} ${R} ${HY - b} ${R} ${HY} C ${R} ${HY + c} ${HX + d} ${B} ${HX} ${B} C ${HX - d} ${B} ${Lx} ${HY + c} ${Lx} ${HY} C ${Lx} ${HY - b} ${HX - a} ${T} ${HX} ${T} Z`;
}

/** A row of overlapping circles along a curve: curls, afro, bumpy hairlines. */
function curls(points: [number, number][], r: number, fill: string, stroke: string) {
  return points.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${r * (0.85 + ((i * 37) % 10) / 40)}" fill="${fill}" stroke="${stroke}" stroke-width="3" stroke-opacity=".3"/>`).join('');
}
const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, n: number): [number, number][] =>
  Array.from({ length: n }, (_, i) => { const a = from + ((to - from) * i) / (n - 1); return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });

export function generateRig(c: CreatorConfig): DrawnRig {
  const animal = generateAnimal(c); // horse and duck villagers have their own sticker-style drawing
  if (animal) return animal;
  const [rx, ry] = FACE[c.face];
  const [bw, belly] = BODY[c.body];
  const skin = c.skin, skinD = dark(skin, 0.16), skinL = light(skin, 0.2);
  const hc = c.hairColor, hd = dark(hc, 0.3), hl = light(hc, 0.22);
  const ink = '#2b2330', T = HY - ry, CHIN = HY + ry;
  const ex = rx * 0.36, ey = HY + 42, my = HY + ry * 0.55;
  const parts: DrawnRig['parts'] = {};
  const oc = c.outfitColor, od = dark(oc, 0.18), ol = light(oc, 0.4);
  const pc = c.pantsColor, pd = dark(pc, 0.2);

  // ---------- Body: legs, bean torso and the big head, in one piece (no neck, chibi style) ----------
  const tTop = CHIN - 46, tBot = tTop + 200, half = bw / 2, bulge = belly;
  const torso = `M ${HX - half + 40} ${tTop} L ${HX + half - 40} ${tTop} Q ${HX + half + 4} ${tTop} ${HX + half + bulge * 0.4} ${tTop + 70}
    Q ${HX + half + bulge} ${tTop + 150} ${HX + half - 30} ${tBot} L ${HX - half + 30} ${tBot}
    Q ${HX - half - bulge} ${tTop + 150} ${HX - half - bulge * 0.4} ${tTop + 70} Q ${HX - half - 4} ${tTop} ${HX - half + 40} ${tTop} Z`;
  const legY = tBot - 30, legH = 96, legX = Math.min(64, half * 0.36);
  const legs = [-1, 1].map(s => `
    <rect x="${HX + s * legX - 38}" y="${legY}" width="76" height="${legH}" rx="30" fill="${pc}"/>
    <rect x="${HX + s * legX - 38}" y="${legY}" width="76" height="26" fill="${pd}" opacity=".25"/>
    <ellipse cx="${HX + s * (legX + 6)}" cy="${legY + legH + 4}" rx="48" ry="26" fill="${c.shoeColor}"/>
    <ellipse cx="${HX + s * (legX + 6) - 12}" cy="${legY + legH - 4}" rx="18" ry="7" fill="#fff" opacity=".35"/>`).join('');
  const ears = [-1, 1].map(s => `<circle cx="${HX + s * (rx - 6)}" cy="${HY + 40}" r="40" fill="${skin}"/><circle cx="${HX + s * (rx - 2)}" cy="${HY + 42}" r="20" fill="${skinD}" opacity=".5"/>`).join('');
  parts.body = L(HX - rx - 60, T - 10, rx * 2 + 120, legY + legH + 40 - (T - 10), `
    ${legs}
    <path d="${torso}" fill="${oc}"/>
    <path d="M ${HX - half + 20} ${tBot - 40} Q ${HX} ${tBot - 10} ${HX + half - 20} ${tBot - 40} L ${HX + half - 30} ${tBot} L ${HX - half + 30} ${tBot} Z" fill="${od}" opacity=".35"/>
    ${ears}
    <path d="${facePath(c.face, rx, ry)}" fill="${skin}"/>
    <path d="${facePath(c.face, rx, ry)}" fill="none" stroke="${skinD}" stroke-width="4" stroke-opacity=".35"/>
    <ellipse cx="${HX}" cy="${CHIN - ry * 0.18}" rx="${rx * 0.72}" ry="${ry * 0.2}" fill="${skinD}" opacity=".12"/>
    <ellipse cx="${HX - rx * 0.42}" cy="${HY - ry * 0.48}" rx="${rx * 0.3}" ry="${ry * 0.16}" fill="${skinL}" opacity=".5"/>
    <ellipse cx="${HX}" cy="${HY + ry * 0.3}" rx="13" ry="9" fill="${skinD}" opacity=".65"/>`);

  // ---------- outfit details (Pants Deco), starting just under the chin ----------
  const nk = CHIN + 4;
  const deco = {
    tee: `<path d="M ${HX - 44} ${nk - 6} Q ${HX} ${nk + 22} ${HX + 44} ${nk - 6}" fill="none" stroke="${od}" stroke-width="9" stroke-linecap="round" opacity=".6"/>`,
    stripes: Array.from({ length: Math.floor(bw / 22) }, (_, i) => {
      const x = HX - half + 22 + i * 22;
      return `<path d="M ${x} ${nk + 6} L ${x} ${tBot - 8}" stroke="${ol}" stroke-width="8" stroke-linecap="round" opacity=".9"/>`;
    }).join(''),
    collar: `<path d="M ${HX - 56} ${nk - 8} L ${HX - 4} ${nk + 40} L ${HX - 70} ${nk + 46} Z M ${HX + 56} ${nk - 8} L ${HX + 4} ${nk + 40} L ${HX + 70} ${nk + 46} Z" fill="#ffffff"/>
      ${[nk + 72, nk + 112].map(y => `<circle cx="${HX}" cy="${y}" r="8" fill="${od}"/>`).join('')}`,
    hoodie: `<path d="M ${HX - 30} ${nk} L ${HX - 34} ${nk + 64} M ${HX + 30} ${nk} L ${HX + 34} ${nk + 64}" stroke="#fff" stroke-width="8" stroke-linecap="round"/>
      <circle cx="${HX - 34}" cy="${nk + 68}" r="7" fill="#fff"/><circle cx="${HX + 34}" cy="${nk + 68}" r="7" fill="#fff"/>
      <path d="M ${HX - half * 0.55} ${tTop + 120} L ${HX + half * 0.55} ${tTop + 120} L ${HX + half * 0.45} ${tBot - 14} L ${HX - half * 0.45} ${tBot - 14} Z" fill="${od}" opacity=".45"/>`,
    cardigan: `<path d="M ${HX - 36} ${nk - 4} L ${HX} ${nk + 70} L ${HX + 36} ${nk - 4} Z" fill="${ol}"/>
      <path d="M ${HX} ${nk + 70} L ${HX} ${tBot - 4}" stroke="${od}" stroke-width="6"/>
      ${[nk + 92, nk + 126].map(y => `<circle cx="${HX + 16}" cy="${y}" r="8" fill="${ol}"/>`).join('')}`,
  }[c.outfit];
  parts.pantsDeco = L(HX - half - bulge - 10, tTop - 10, bw + bulge * 2 + 20, tBot - tTop + 20, deco);

  // ---------- stubby arms (L_hand / R_hand), swinging from the shoulder, tucked behind the body ----------
  const arm = (s: -1 | 1) => {
    const sx = HX + s * (half - 18), top = tTop + 34, len = 118;
    const sleeve = c.outfit === 'tee' || c.outfit === 'stripes' ? len * 0.55 : len * 0.82;
    const g = `<g transform="rotate(${s * -24} ${sx} ${top})">
      <rect x="${sx - 30}" y="${top - 6}" width="60" height="${len}" rx="30" fill="${skin}"/>
      <rect x="${sx - 32}" y="${top - 10}" width="64" height="${sleeve}" rx="30" fill="${oc}"/>
      ${c.outfit === 'stripes' ? `<path d="M ${sx - 14} ${top} L ${sx - 14} ${top + sleeve - 10} M ${sx + 10} ${top} L ${sx + 10} ${top + sleeve - 10}" stroke="${ol}" stroke-width="7" stroke-linecap="round"/>` : ''}
      <circle cx="${sx}" cy="${top + len - 4}" r="30" fill="${skin}"/></g>`;
    const x0 = s < 0 ? sx - 110 : sx - 40;
    return L(x0, top - 50, 150, len + 120, g);
  };
  parts.lHand = arm(-1);
  parts.rHand = arm(1);

  // ---------- eyes: big shiny irises, tiny whites (lids are generated by the rig) ----------
  const eye = (cx: number, s: -1 | 1): [DrawnLayer, DrawnLayer] => {
    const lash = c.lashes ? `<path d="M ${cx - 32} ${ey - 18} Q ${cx} ${ey - 52} ${cx + 32} ${ey - 18}" stroke="${ink}" stroke-width="9" fill="none" stroke-linecap="round"/>
      <path d="M ${cx + s * 28} ${ey - 28} l ${s * 16} -12" stroke="${ink}" stroke-width="7" stroke-linecap="round"/>` : '';
    const iris = c.eyeColor, irisD = dark(iris, 0.6);
    const shine = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x - r * 1.8}" cy="${y + r * 2.4}" r="${r * 0.45}" fill="#fff" opacity=".9"/>`;
    let white: string, pupil: string;
    switch (c.eyes) {
      case 'almond':
        white = `<path d="M ${cx - 40} ${ey} Q ${cx} ${ey - 40} ${cx + 40} ${ey} Q ${cx} ${ey + 34} ${cx - 40} ${ey} Z" fill="#fff"/>`;
        pupil = `<ellipse cx="${cx}" cy="${ey}" rx="22" ry="24" fill="${irisD}"/><ellipse cx="${cx}" cy="${ey + 6}" rx="16" ry="14" fill="${iris}" opacity=".85"/>${shine(cx + 8, ey - 9, 7)}`;
        break;
      case 'sleepy':
        white = `<path d="M ${cx - 36} ${ey - 2} L ${cx + 36} ${ey - 2} Q ${cx + 34} ${ey + 34} ${cx} ${ey + 36} Q ${cx - 34} ${ey + 34} ${cx - 36} ${ey - 2} Z" fill="#fff"/>
          <path d="M ${cx - 38} ${ey - 2} L ${cx + 38} ${ey - 2}" stroke="${ink}" stroke-width="8" stroke-linecap="round"/>`;
        pupil = `<path d="M ${cx - 22} ${ey + 2} L ${cx + 22} ${ey + 2} Q ${cx + 22} ${ey + 30} ${cx} ${ey + 30} Q ${cx - 22} ${ey + 30} ${cx - 22} ${ey + 2} Z" fill="${irisD}"/><circle cx="${cx + 8}" cy="${ey + 10}" r="5" fill="#fff"/>`;
        break;
      case 'sparkle':
        white = `<ellipse cx="${cx}" cy="${ey}" rx="38" ry="44" fill="#fff"/>`;
        pupil = `<ellipse cx="${cx}" cy="${ey + 2}" rx="30" ry="36" fill="${irisD}"/><ellipse cx="${cx}" cy="${ey + 14}" rx="22" ry="18" fill="${iris}" opacity=".9"/>
          ${shine(cx + 10, ey - 12, 9)}<path d="M ${cx - 12} ${ey - 20} l 3 -8 l 3 8 l 8 3 l -8 3 l -3 8 l -3 -8 l -8 -3 Z" fill="#fff"/>`;
        break;
      case 'cat':
        white = `<path d="M ${cx - 40} ${ey + 8} Q ${cx - 6} ${ey - 38} ${cx + 40} ${ey - 10} Q ${cx + 6} ${ey + 34} ${cx - 40} ${ey + 8} Z" fill="#fff" transform="${s > 0 ? '' : `scale(-1 1) translate(${-2 * cx} 0)`}"/>`;
        pupil = `<ellipse cx="${cx}" cy="${ey}" rx="18" ry="24" fill="${iris}"/><ellipse cx="${cx}" cy="${ey}" rx="6" ry="18" fill="${irisD}"/><circle cx="${cx + 7}" cy="${ey - 9}" r="5" fill="#fff"/>`;
        break;
      case 'dot':
        white = `<ellipse cx="${cx}" cy="${ey}" rx="24" ry="30" fill="#fff"/>`;
        pupil = `<ellipse cx="${cx}" cy="${ey}" rx="22" ry="28" fill="${ink}"/>${shine(cx + 7, ey - 9, 6)}`;
        break;
      default:
        white = `<ellipse cx="${cx}" cy="${ey}" rx="34" ry="40" fill="#fff"/>`;
        pupil = `<ellipse cx="${cx}" cy="${ey + 2}" rx="27" ry="33" fill="${irisD}"/><ellipse cx="${cx}" cy="${ey + 12}" rx="19" ry="17" fill="${iris}" opacity=".85"/>${shine(cx + 9, ey - 10, 8)}`;
    }
    return [L(cx - 48, ey - 56, 96, 112, white + lash), L(cx - 34, ey - 38, 68, 76, pupil)];
  };
  [parts.lEyeWhite, parts.lPupil] = eye(HX - ex, -1);
  [parts.rEyeWhite, parts.rPupil] = eye(HX + ex, 1);

  // ---------- brows: small and soft ----------
  const bc = c.hair === 'bald' || c.hairColor === '#eeeeec' || c.hairColor === '#b8b8bc' ? dark(hc, 0.35) : dark(hc, 0.1);
  const brow = (cx: number, s: -1 | 1) => {
    const by = ey - (c.eyes === 'sleepy' ? 58 : 72);
    const d = {
      soft: `<path d="M ${cx - 24} ${by + 6} Q ${cx} ${by - 8} ${cx + 24} ${by + 6}" stroke="${bc}" stroke-width="11" fill="none" stroke-linecap="round"/>`,
      straight: `<path d="M ${cx - 24} ${by + (s < 0 ? 3 : 0)} L ${cx + 24} ${by + (s > 0 ? 3 : 0)}" stroke="${bc}" stroke-width="12" stroke-linecap="round"/>`,
      thick: `<path d="M ${cx - 28} ${by + 5} Q ${cx} ${by - 10} ${cx + 28} ${by + 3}" stroke="${bc}" stroke-width="20" fill="none" stroke-linecap="round"/>`,
      arched: `<path d="M ${cx - 26} ${by + 8} Q ${cx + s * 4} ${by - 18} ${cx + 26} ${by + 6}" stroke="${bc}" stroke-width="10" fill="none" stroke-linecap="round"/>`,
    }[c.brows];
    return L(cx - 40, by - 28, 80, 52, d);
  };
  parts.lBrow = brow(HX - ex, -1);
  parts.rBrow = brow(HX + ex, 1);

  // ---------- mouth: tiny (Smile / Frown share a centre) ----------
  const mouth = (smile: boolean) => {
    const k = smile ? 1 : -1, w = c.mouth === 'wide' ? 34 : c.mouth === 'cat' ? 28 : 20, y = my + (smile ? -5 : 5);
    const d = c.mouth === 'cat'
      ? `<path d="M ${HX - w} ${y} Q ${HX - w / 2} ${y + 16 * k} ${HX} ${y} Q ${HX + w / 2} ${y + 16 * k} ${HX + w} ${y}" stroke="${ink}" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
      : c.mouth === 'wide' && smile
        ? `<path d="M ${HX - w} ${y} Q ${HX} ${y + 44} ${HX + w} ${y} Z" fill="#6e2a3a"/><ellipse cx="${HX}" cy="${y + 20}" rx="12" ry="7" fill="#e7808e"/>`
        : `<path d="M ${HX - w} ${y} Q ${HX} ${y + 20 * k} ${HX + w} ${y}" stroke="${ink}" stroke-width="8" fill="none" stroke-linecap="round"/>`;
    return L(HX - w - 16, my - 30, (w + 16) * 2, 60, d);
  };
  parts.smile = mouth(true);
  parts.frown = mouth(false);

  // ---------- blush ----------
  const bx = rx * 0.6, byy = ey + 62, bcol = c.blushColor;
  const cheek = (x: number) => ({
    none: `<ellipse cx="${x}" cy="${byy}" rx="38" ry="20" fill="${bcol}" filter="url(#b)"/>`,
    soft: `<ellipse cx="${x}" cy="${byy}" rx="44" ry="24" fill="${bcol}" filter="url(#b)"/>`,
    round: `<ellipse cx="${x}" cy="${byy}" rx="30" ry="24" fill="${bcol}" opacity=".85"/>`,
    lines: `<ellipse cx="${x}" cy="${byy}" rx="40" ry="20" fill="${bcol}" opacity=".45" filter="url(#b)"/>${[-16, 0, 16].map(o => `<path d="M ${x + o - 6} ${byy + 9} L ${x + o + 6} ${byy - 9}" stroke="${dark(bcol, 0.25)}" stroke-width="5" stroke-linecap="round"/>`).join('')}`,
  })[c.blush];
  parts.blush = L(HX - bx - 64, byy - 44, (bx + 64) * 2, 88, `<defs><filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter></defs>${cheek(HX - bx)}${cheek(HX + bx)}`);

  // ---------- facial hair (drawn on the face, under the mouth so expressions still show) ----------
  const extras: DrawnLayer[] = [];
  if (c.facialHair !== 'none') {
    const fh = c.hair === 'bald' ? '#3d2a1f' : hc, fhd = dark(fh, 0.2), jaw = CHIN - 6;
    const beard = `M ${HX - rx + 18} ${HY + 30} Q ${HX - rx + 10} ${jaw - 10} ${HX - rx * 0.45} ${jaw + 10} Q ${HX} ${jaw + 46} ${HX + rx * 0.45} ${jaw + 10}
      Q ${HX + rx - 10} ${jaw - 10} ${HX + rx - 18} ${HY + 30} Q ${HX + rx * 0.62} ${my - 30} ${HX + rx * 0.3} ${my - 8}
      Q ${HX} ${my - 34} ${HX - rx * 0.3} ${my - 8} Q ${HX - rx * 0.62} ${my - 30} ${HX - rx + 18} ${HY + 30} Z`;
    const stache = `M ${HX - 56} ${my - 6} Q ${HX - 30} ${my - 34} ${HX} ${my - 18} Q ${HX + 30} ${my - 34} ${HX + 56} ${my - 6} Q ${HX + 24} ${my - 14} ${HX} ${my - 8} Q ${HX - 24} ${my - 14} ${HX - 56} ${my - 6} Z`;
    const art = {
      beard: `<path d="${beard}" fill="${fh}"/><path d="${stache}" fill="${fhd}"/>`,
      stubble: `<path d="M ${HX - rx * 0.74} ${my - 18} Q ${HX - rx * 0.66} ${jaw + 4} ${HX} ${jaw + 26} Q ${HX + rx * 0.66} ${jaw + 4} ${HX + rx * 0.74} ${my - 18}
        Q ${HX + rx * 0.3} ${my + 4} ${HX} ${my - 22} Q ${HX - rx * 0.3} ${my + 4} ${HX - rx * 0.74} ${my - 18} Z" fill="${dark(skin, 0.3)}" opacity=".32"/>` +
        Array.from({ length: 34 }, (_, i) => {
          const a = Math.PI * (0.12 + (0.76 * i) / 33), r = (i % 3) * 12;
          return `<circle cx="${HX - Math.cos(a) * (rx * 0.52 - r)}" cy="${my + 18 + Math.sin(a) * (34 - r * 0.5)}" r="3" fill="${fhd}" opacity=".35"/>`;
        }).join(''),
      goatee: `<path d="M ${HX - 34} ${my + 22} Q ${HX} ${my + 12} ${HX + 34} ${my + 22} Q ${HX + 26} ${jaw + 8} ${HX} ${jaw + 16} Q ${HX - 26} ${jaw + 8} ${HX - 34} ${my + 22} Z" fill="${fh}"/><path d="${stache}" fill="${fh}"/>`,
      mustache: `<path d="${stache}" fill="${fh}"/>`,
    }[c.facialHair];
    extras.push(L(HX - rx, HY, rx * 2, ry + 60, art));
  }

  Object.assign(parts, headwear(c, { HX, HY, rx, ry, ex, ey }));

  return fillMissing({
    name: c.name || 'My avatar', width: 1000, height: 1000, parts, extras, skin, ink,
    blushRest: { none: 0, soft: 0.35, round: 0.55, lines: 0.5 }[c.blush],
  });
}

/** Head shape the hair, glasses and hats are fitted to (people and animal villagers share them). */
export interface HeadFit { HX: number; HY: number; rx: number; ry: number; ex: number; ey: number }

/** Hair, glasses and hat as rig layers, fitted to a head. */
export function headwear(c: CreatorConfig, { HX, HY, rx, ry, ex, ey }: HeadFit): DrawnRig['parts'] {
  const parts: DrawnRig['parts'] = {};
  const hc = c.hairColor, hd = dark(hc, 0.3), hl = light(hc, 0.22);
  const T = HY - ry, CHIN = HY + ry;
  // ---------- hair ----------
  const hs = `stroke="${hd}" stroke-width="3" stroke-opacity=".35" stroke-linejoin="round"`; // soft, nearly outline-free
  const sheen = `<path d="M ${HX - rx * 0.55} ${T + 40} Q ${HX - rx * 0.2} ${T + 8} ${HX + rx * 0.1} ${T + 20}" stroke="${hl}" stroke-width="10" fill="none" stroke-linecap="round" opacity=".7"/>`;
  const capTo = (hairline: number) => `M ${HX - rx - 10} ${HY + 10} ${dome(HX - rx - 10, HX + rx + 10, HY + 10, T - 16, 0.04)} Q ${HX + rx * 0.7} ${hairline - 30} ${HX} ${hairline} Q ${HX - rx * 0.7} ${hairline - 30} ${HX - rx - 10} ${HY + 10} Z`;
  const fringe = `M ${HX - rx - 12} ${HY + 4} ${dome(HX - rx - 12, HX + rx + 12, HY + 4, T - 18, 0.04)}
    L ${HX + rx - 14} ${HY - ry * 0.2} Q ${HX + rx * 0.45} ${HY - ry * 0.62} ${HX + rx * 0.12} ${HY - ry * 0.36}
    Q ${HX - rx * 0.2} ${HY - ry * 0.66} ${HX - rx * 0.5} ${HY - ry * 0.4} Q ${HX - rx * 0.75} ${HY - ry * 0.6} ${HX - rx + 14} ${HY - ry * 0.18} Z`;
  let back = '', front = '';
  switch (c.hair) {
    case 'short': front = `<path d="${fringe}" fill="${hc}" ${hs}/>${sheen}`; break;
    case 'sidepart':
      front = `<path d="M ${HX - rx - 12} ${HY + 6} ${dome(HX - rx - 12, HX + rx + 12, HY + 6, T - 18, 0.04)} L ${HX + rx - 18} ${HY - ry * 0.3}
        Q ${HX + rx * 0.3} ${HY - ry * 0.62} ${HX - rx * 0.2} ${HY - ry * 0.48} Q ${HX - rx * 0.7} ${HY - ry * 0.3} ${HX - rx + 8} ${HY - ry * 0.05} Z" fill="${hc}" ${hs}/>
        <path d="M ${HX + rx * 0.3} ${T + 8} Q ${HX} ${HY - ry * 0.6} ${HX - rx * 0.55} ${HY - ry * 0.4}" stroke="${hd}" stroke-width="6" fill="none" stroke-linecap="round"/>${sheen}`;
      break;
    case 'bob':
      back = `<path d="M ${HX - rx - 34} ${HY + ry * 0.62} L ${HX - rx - 34} ${HY} ${dome(HX - rx - 34, HX + rx + 34, HY, T - 30, 0.02)} L ${HX + rx + 34} ${HY + ry * 0.62} Q ${HX} ${HY + ry * 0.75} ${HX - rx - 34} ${HY + ry * 0.62} Z" fill="${hd}"/>`;
      front = `<path d="M ${HX - rx - 30} ${HY + ry * 0.58} L ${HX - rx - 30} ${HY} ${dome(HX - rx - 30, HX + rx + 30, HY, T - 22, 0.02)} L ${HX + rx + 30} ${HY + ry * 0.58} L ${HX + rx - 6} ${HY + ry * 0.58}
        Q ${HX + rx - 4} ${HY - ry * 0.1} ${HX + rx - 24} ${HY - ry * 0.34} L ${HX - rx + 24} ${HY - ry * 0.34} Q ${HX - rx + 4} ${HY - ry * 0.1} ${HX - rx + 6} ${HY + ry * 0.58} Z" fill="${hc}" ${hs}/>${sheen}`;
      break;
    case 'long':
      back = `<path d="M ${HX - rx - 40} ${CHIN + 120} L ${HX - rx - 40} ${HY} ${dome(HX - rx - 40, HX + rx + 40, HY, T - 34, 0.02)} L ${HX + rx + 40} ${CHIN + 120} Q ${HX} ${CHIN + 150} ${HX - rx - 40} ${CHIN + 120} Z" fill="${hd}"/>`;
      front = `<path d="M ${HX - rx - 22} ${CHIN + 100} L ${HX - rx - 22} ${HY} ${dome(HX - rx - 22, HX + rx + 22, HY, T - 22, 0.02)} L ${HX + rx + 22} ${CHIN + 100} L ${HX + rx - 30} ${CHIN + 80}
        Q ${HX + rx + 8} ${HY} ${HX + rx * 0.1} ${HY - ry * 0.55} Q ${HX - rx * 0.1} ${HY - ry * 0.62} ${HX - rx * 0.1} ${HY - ry * 0.55}
        Q ${HX - rx - 8} ${HY} ${HX - rx + 30} ${CHIN + 80} Z" fill="${hc}" ${hs}/>
        <path d="M ${HX} ${T - 8} L ${HX - rx * 0.1} ${HY - ry * 0.58}" stroke="${hd}" stroke-width="5"/>${sheen}`;
      break;
    case 'bun':
      front = `<circle cx="${HX}" cy="${T - 34}" r="62" fill="${hc}" ${hs}/><path d="M ${HX - 40} ${T - 50} Q ${HX} ${T - 80} ${HX + 36} ${T - 46}" stroke="${hl}" stroke-width="8" fill="none" stroke-linecap="round" opacity=".7"/>
        <path d="${capTo(HY - ry * 0.52)}" fill="${hc}" ${hs}/>${sheen}`;
      break;
    case 'ponytail':
      back = `<path d="M ${HX + rx * 0.5} ${T + 30} C ${HX + rx + 120} ${T + 10} ${HX + rx + 90} ${HY + ry * 0.9} ${HX + rx + 30} ${HY + ry + 60} C ${HX + rx + 40} ${HY + ry * 0.4} ${HX + rx + 10} ${T + 80} ${HX + rx * 0.5} ${T + 30} Z" fill="${hc}" ${hs}/>`;
      front = `<path d="${fringe}" fill="${hc}" ${hs}/><circle cx="${HX + rx * 0.78}" cy="${T + 36}" r="16" fill="#e86f8f" stroke="${dark('#e86f8f')}" stroke-width="4"/>${sheen}`;
      break;
    case 'curly':
      back = curls(arc(HX, HY - 10, rx + 30, ry + 22, Math.PI * 0.85, Math.PI * 2.15, 15), 46, hd, hd);
      front = `<path d="${capTo(HY - ry * 0.5)}" fill="${hc}"/>` + curls(arc(HX, HY - ry * 0.15, rx * 0.95, ry * 0.62, Math.PI * 1.05, Math.PI * 1.95, 9), 34, hc, hd);
      break;
    case 'afro':
      back = curls(arc(HX, HY - 40, rx + 90, ry + 70, 0, Math.PI * 2, 22), 62, hc, hd) + `<ellipse cx="${HX}" cy="${HY - 40}" rx="${rx + 70}" ry="${ry + 50}" fill="${hc}"/>`;
      front = curls(arc(HX, HY - ry * 0.1, rx * 0.98, ry * 0.68, Math.PI * 1.08, Math.PI * 1.92, 9), 30, hc, hd);
      break;
    case 'braids': {
      const braid = (x: number) => Array.from({ length: 6 }, (_, i) => `<ellipse cx="${x}" cy="${HY + 60 + i * 56}" rx="32" ry="34" fill="${i % 2 ? hc : hl}" ${hs}/>`).join('') +
        `<circle cx="${x}" cy="${HY + 60 + 6 * 56}" r="14" fill="#e86f8f"/>`;
      front = `<path d="${capTo(HY - ry * 0.5)}" fill="${hc}" ${hs}/><path d="M ${HX} ${T - 10} L ${HX} ${HY - ry * 0.52}" stroke="${hd}" stroke-width="5"/>${braid(HX - rx - 6)}${braid(HX + rx + 6)}${sheen}`;
      break;
    }
    case 'spiky': {
      const spikes = Array.from({ length: 7 }, (_, i) => {
        const x = HX - rx + (i * rx * 2) / 6, y = T - 10 - (i % 2 ? 50 : 80);
        return `${x} ${y} ${x + rx / 6} ${T + 30}`;
      }).join(' L ');
      front = `<path d="M ${HX - rx - 12} ${HY} L ${spikes} L ${HX + rx + 12} ${HY} L ${HX + rx - 10} ${HY - ry * 0.25} L ${HX + rx * 0.5} ${HY - ry * 0.55} L ${HX + rx * 0.2} ${HY - ry * 0.32} L ${HX - rx * 0.15} ${HY - ry * 0.58} L ${HX - rx * 0.5} ${HY - ry * 0.34} L ${HX - rx + 10} ${HY - ry * 0.25} Z" fill="${hc}" ${hs}/>`;
      break;
    }
    case 'buzz': front = `<path d="${capTo(HY - ry * 0.55)}" fill="${hc}" opacity=".9"/><path d="${capTo(HY - ry * 0.55)}" fill="none" ${hs} opacity=".5"/>`; break;
    case 'bald': front = `<path d="M ${HX - rx - 4} ${HY + 20} Q ${HX - rx - 16} ${HY - 40} ${HX - rx + 20} ${HY - ry * 0.45} M ${HX + rx + 4} ${HY + 20} Q ${HX + rx + 16} ${HY - 40} ${HX + rx - 20} ${HY - ry * 0.45}" stroke="${hc}" stroke-width="22" fill="none" stroke-linecap="round" opacity=".9"/>`; break;
  }
  const HB = { x: HX - rx - 180, y: T - 200, w: rx * 2 + 360, h: CHIN + 260 - (T - 200) };
  if (back) parts.hairBack = L(HB.x, HB.y, HB.w, HB.h, back);
  if (front) parts.hairFront = L(HB.x, HB.y, HB.w, HB.h, front);

  // ---------- glasses & hat ----------
  if (c.glasses === 'goggles') {
    // One wide visor with a strap: chunky and readable at small sizes.
    const fr = '#3b3440', w = ex * 2 + 120, h = 92;
    parts.glasses = L(HX - rx - 20, ey - 80, rx * 2 + 40, 160,
      `<path d="M ${HX - rx + 4} ${ey - 6} L ${HX - w / 2} ${ey - 6} M ${HX + w / 2} ${ey - 6} L ${HX + rx - 4} ${ey - 6}" stroke="${fr}" stroke-width="16" stroke-linecap="round"/>
       <rect x="${HX - w / 2}" y="${ey - h / 2}" width="${w}" height="${h}" rx="40" fill="#cfe6ff" fill-opacity=".35" stroke="${fr}" stroke-width="12"/>
       <path d="M ${HX - w / 2 + 30} ${ey - 22} L ${HX - w / 2 + 70} ${ey - 22}" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".8"/>`);
  } else if (c.glasses !== 'none') {
    const fr = '#3b3440', lens = c.glasses === 'round'
      ? [-1, 1].map(s => `<circle cx="${HX + s * ex}" cy="${ey}" r="52" fill="#dff0ff" fill-opacity=".18" stroke="${fr}" stroke-width="8"/>`).join('')
      : [-1, 1].map(s => `<rect x="${HX + s * ex - 56}" y="${ey - 44}" width="112" height="88" rx="18" fill="#dff0ff" fill-opacity=".18" stroke="${fr}" stroke-width="8"/>`).join('');
    parts.glasses = L(HX - rx - 20, ey - 80, rx * 2 + 40, 160,
      `${lens}<path d="M ${HX - ex + 52} ${ey - 4} Q ${HX} ${ey - 22} ${HX + ex - 52} ${ey - 4}" stroke="${fr}" stroke-width="7" fill="none"/>
       <path d="M ${HX - ex - 54} ${ey - 8} L ${HX - rx + 2} ${ey - 16} M ${HX + ex + 54} ${ey - 8} L ${HX + rx - 2} ${ey - 16}" stroke="${fr}" stroke-width="7"/>`);
  }
  if (c.hat !== 'none') {
    const k = c.hatColor, kd = dark(k, 0.25), band = HY - ry * 0.42;
    const hat = c.hat === 'beanie'
      ? `<path d="M ${HX - rx - 16} ${band} ${dome(HX - rx - 16, HX + rx + 16, band, T - 46, 0.02)} Z" fill="${k}" stroke="${kd}" stroke-width="6"/>
         <rect x="${HX - rx - 22}" y="${band - 34}" width="${rx * 2 + 44}" height="56" rx="24" fill="${kd}"/>
         ${Array.from({ length: 11 }, (_, i) => `<path d="M ${HX - rx + i * (rx * 2) / 10} ${band - 28} L ${HX - rx + i * (rx * 2) / 10} ${band + 16}" stroke="${k}" stroke-width="5"/>`).join('')}
         <circle cx="${HX}" cy="${T - 66}" r="30" fill="${light(k, 0.4)}" stroke="${kd}" stroke-width="5"/>`
      : `<path d="M ${HX - rx - 8} ${band} ${dome(HX - rx - 8, HX + rx + 8, band, T - 26, 0.02)} Z" fill="${k}" stroke="${kd}" stroke-width="6"/>
         <path d="M ${HX - rx * 0.3} ${band - 6} Q ${HX + rx * 0.9} ${band - 30} ${HX + rx * 1.45} ${band + 18} Q ${HX + rx * 0.6} ${band + 30} ${HX - rx * 0.3} ${band + 10} Z" fill="${kd}"/>
         <circle cx="${HX}" cy="${T - 34}" r="10" fill="${kd}"/>`;
    parts.hat = L(HX - rx - 40, T - 110, rx * 3 + 60, band - (T - 110) + 60, hat);
  }
  return parts;
}
