// Animal villagers for the avatar studio: a round chick-duck and a little pony, drawn in a sticker style
// (thick soft-brown outline, flat colours, tiny limbs). Original drawings, built as the same rig layers as
// everything else, so they blink, look around, smile, frown, blush, wave and go 3D.
import type { DrawnLayer, DrawnRig } from '../drawn/types';
import { fillMissing } from '../drawn/fillMissing';
import { svgLayer as L } from '../drawn/svgLayer';
import type { CreatorConfig } from './creatorConfig';
import { headwear, type HeadFit } from './generate';

const mix = (hex: string, to: string, t: number) => {
  const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('');
};
const OUT = '#5a3a28';                       // the soft dark-brown outline
const line = (w = 13) => `stroke="${OUT}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const ink = '#3b2418';

/** Dot eyes with a shine; the white layer is just a soft rim so the rig's eyelids have something to close over. */
function dotEyes(cx: number, cy: number, dx: number, r: number, fur: string, iris = ink): [DrawnLayer, DrawnLayer, DrawnLayer, DrawnLayer] {
  const one = (x: number): [DrawnLayer, DrawnLayer] => [
    L(x - r * 1.6, cy - r * 1.9, r * 3.2, r * 3.8, `<ellipse cx="${x}" cy="${cy}" rx="${r * 1.15}" ry="${r * 1.4}" fill="${mix(fur, '#ffffff', 0.5)}"/>`),
    L(x - r * 1.2, cy - r * 1.5, r * 2.4, r * 3, `<ellipse cx="${x}" cy="${cy}" rx="${r}" ry="${r * 1.22}" fill="${iris}"/><circle cx="${x + r * 0.35}" cy="${cy - r * 0.45}" r="${r * 0.32}" fill="#fff"/>`),
  ];
  const [lw, lp] = one(cx - dx), [rw, rp] = one(cx + dx);
  return [lw, lp, rw, rp];
}
const brows = (cx: number, y: number, dx: number) => [-1, 1].map(s =>
  L(cx + s * dx - 34, y - 22, 68, 44, `<path d="M ${cx + s * dx - 20} ${y + 4} Q ${cx + s * dx} ${y - 8} ${cx + s * dx + 20} ${y + 4}" stroke="${OUT}" stroke-width="9" fill="none" stroke-linecap="round"/>`));

function blushLayer(cx: number, y: number, dx: number, color: string, style: CreatorConfig['blush']) {
  const r = style === 'round' ? [30, 22] : [40, 22];
  return L(cx - dx - 60, y - 40, dx * 2 + 120, 80,
    `<defs><filter id="ab" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${style === 'round' ? 1 : 6}"/></filter></defs>
     ${[-1, 1].map(s => `<ellipse cx="${cx + s * dx}" cy="${y}" rx="${r[0]}" ry="${r[1]}" fill="${color}" opacity=".85" filter="url(#ab)"/>`).join('')}`);
}

/**
 * Hairstyles, glasses and hats from the studio, fitted to the animal's head. 'Short' keeps the animal's own
 * tuft or mane; any other style replaces it.
 */
function dressUp(c: CreatorConfig, parts: DrawnRig['parts'], fit: HeadFit) {
  const w = headwear(c, fit);
  if (c.hair !== 'short') {
    delete parts.hairBack; delete parts.hairFront;
    if (w.hairBack) parts.hairBack = w.hairBack;
    if (w.hairFront) parts.hairFront = w.hairFront;
  }
  if (w.glasses) parts.glasses = w.glasses;
  if (w.hat) parts.hat = w.hat;
}

function duck(c: CreatorConfig): DrawnRig {
  const fur = c.skin, light = mix(fur, '#ffffff', 0.45), shade = mix(fur, '#c98a2b', 0.28);
  const feet = c.shoeColor, beak = '#f29a3a', beakD = '#d9772a';
  const CX = 500, CY = 480;
  // One round egg-shaped body (head and body together), like a little chick.
  const egg = `M ${CX} ${CY - 300} C ${CX + 190} ${CY - 300} ${CX + 300} ${CY - 160} ${CX + 300} ${CY + 40} C ${CX + 300} ${CY + 230} ${CX + 170} ${CY + 300} ${CX} ${CY + 300}
    C ${CX - 170} ${CY + 300} ${CX - 300} ${CY + 230} ${CX - 300} ${CY + 40} C ${CX - 300} ${CY - 160} ${CX - 190} ${CY - 300} ${CX} ${CY - 300} Z`;
  const foot = (s: number) => `<path d="M ${CX + s * 115 - 72} ${CY + 330} Q ${CX + s * 115 - 80} ${CY + 270} ${CX + s * 115} ${CY + 276} Q ${CX + s * 115 + 80} ${CY + 270} ${CX + s * 115 + 72} ${CY + 330} Q ${CX + s * 115} ${CY + 356} ${CX + s * 115 - 72} ${CY + 330} Z" fill="${feet}" ${line(11)}/>`;
  const parts: DrawnRig['parts'] = {};
  parts.body = L(CX - 330, CY - 330, 660, 710, `
    ${foot(-1)}${foot(1)}
    <path d="${egg}" fill="${fur}" ${line(14)}/>
    <path d="M ${CX - 170} ${CY - 210} Q ${CX} ${CY - 300} ${CX + 170} ${CY - 210} Q ${CX} ${CY - 250} ${CX - 170} ${CY - 210} Z" fill="${light}" opacity=".9"/>
    <path d="M ${CX - 240} ${CY + 120} Q ${CX} ${CY + 290} ${CX + 240} ${CY + 120} Q ${CX + 200} ${CY + 260} ${CX} ${CY + 280} Q ${CX - 200} ${CY + 260} ${CX - 240} ${CY + 120} Z" fill="${shade}" opacity=".35"/>
    <path d="M ${CX - 70} ${CY + 10} Q ${CX} ${CY - 26} ${CX + 70} ${CY + 10} Q ${CX + 70} ${CY + 52} ${CX} ${CY + 60} Q ${CX - 70} ${CY + 52} ${CX - 70} ${CY + 10} Z" fill="${beak}" ${line(11)}/>
    <path d="M ${CX - 40} ${CY + 4} Q ${CX} ${CY - 12} ${CX + 40} ${CY + 4}" stroke="#ffd29a" stroke-width="8" fill="none" stroke-linecap="round"/>`);
  // Little wings (they wave).
  const wing = (s: -1 | 1) => {
    const sx = CX + s * 278, top = CY + 10;
    const g = `<path d="M ${sx} ${top} Q ${sx + s * 90} ${top + 10} ${sx + s * 92} ${top + 70} Q ${sx + s * 70} ${top + 120} ${sx} ${top + 110} Z" fill="${fur}" ${line(12)}/>`;
    return s < 0 ? L(sx - 110, top - 30, 130, 170, g) : L(sx - 20, top - 30, 130, 170, g);
  };
  parts.lHand = wing(-1); parts.rHand = wing(1);
  const [lw, lp, rw, rp] = dotEyes(CX, CY - 80, 120, 22, fur, mix(c.eyeColor, ink, 0.45));
  Object.assign(parts, { lEyeWhite: lw, lPupil: lp, rEyeWhite: rw, rPupil: rp });
  const [lb, rb] = brows(CX, CY - 150, 120);
  parts.lBrow = lb; parts.rBrow = rb;
  // The beak is the mouth: a smile/frown line under it.
  const mouth = (k: 1 | -1) => L(CX - 50, CY + 40, 100, 70, `<path d="M ${CX - 26} ${CY + 70} Q ${CX} ${CY + 70 + 18 * k} ${CX + 26} ${CY + 70}" stroke="${beakD}" stroke-width="8" fill="none" stroke-linecap="round"/>`);
  parts.smile = mouth(1); parts.frown = mouth(-1);
  if (c.blush !== 'none') parts.blush = blushLayer(CX, CY + 10, 190, c.blushColor, c.blush);
  // A tiny tuft on top (feather or hair colour).
  parts.hairFront = L(CX - 80, CY - 420, 160, 150, [-1, 0, 1].map(i =>
    `<path d="M ${CX + i * 22} ${CY - 296} Q ${CX + i * 46} ${CY - 360 + Math.abs(i) * 16} ${CX + i * 34 + 8} ${CY - 390 + Math.abs(i) * 30}" stroke="${OUT}" stroke-width="10" fill="none" stroke-linecap="round"/>`).join(''));
  dressUp(c, parts, { HX: CX, HY: CY - 70, rx: 262, ry: 230, ex: 120, ey: CY - 80 });
  // A neckerchief in the outfit colour (ducks don't wear trousers).
  if (c.outfit !== 'tee') parts.pantsDeco = L(CX - 170, CY + 90, 340, 160, `<path d="M ${CX - 150} ${CY + 110} Q ${CX} ${CY + 160} ${CX + 150} ${CY + 110} L ${CX} ${CY + 230} Z" fill="${c.outfitColor}" ${line(10)}/>
    ${c.outfit === 'stripes' ? `<path d="M ${CX - 90} ${CY + 140} L ${CX + 90} ${CY + 140} M ${CX - 50} ${CY + 175} L ${CX + 50} ${CY + 175}" stroke="#fff" stroke-width="10" opacity=".8"/>` : ''}`);
  return fillMissing({ name: c.name || 'Duckie', width: 1000, height: 1000, parts, extras: [], skin: fur, ink, blushRest: c.blush === 'none' ? 0 : 0.5 });
}

function horse(c: CreatorConfig): DrawnRig {
  const fur = c.skin, snout = mix(fur, '#fff6e2', 0.55), belly = mix(fur, '#fff6e2', 0.3), earPink = '#f2a8a3';
  const mane = c.hairColor, maneHi = mix(mane, '#ffffff', 0.22), hoof = c.shoeColor;
  const CX = 500;
  const parts: DrawnRig['parts'] = {};
  // Tall pointed ears with pink insides.
  const ear = (s: number) => `<path d="M ${CX + s * 70} 190 Q ${CX + s * 96} 40 ${CX + s * 160} 36 Q ${CX + s * 196} 110 ${CX + s * 172} 220 Z" fill="${fur}" ${line(12)}/>
    <path d="M ${CX + s * 100} 180 Q ${CX + s * 118} 86 ${CX + s * 152} 80 Q ${CX + s * 172} 130 ${CX + s * 156} 196 Z" fill="${earPink}"/>`;
  // A sitting, chubby body with back legs poking out to the sides.
  const backLeg = (s: number) => {
    const x = CX + s * 172, y = 770;
    return `<g transform="rotate(${s * -30} ${x} ${y})">
      <path d="M ${x - 46} ${y - 40} L ${x - 46} ${y + 60} Q ${x} ${y + 84} ${x + 46} ${y + 60} L ${x + 46} ${y - 40} Z" fill="${fur}" ${line(12)}/>
      <path d="M ${x - 46} ${y + 26} L ${x + 46} ${y + 26} L ${x + 46} ${y + 60} Q ${x} ${y + 84} ${x - 46} ${y + 60} Z" fill="${hoof}" ${line(10)}/></g>`;
  };
  // A long horse face: widest at the cheeks, narrowing to a soft snout.
  const head = `M ${CX} 130 C ${CX + 120} 130 ${CX + 192} 210 ${CX + 190} 320 C ${CX + 188} 410 ${CX + 150} 470 ${CX + 136} 520
    C ${CX + 120} 584 ${CX + 60} 596 ${CX} 596 C ${CX - 60} 596 ${CX - 120} 584 ${CX - 136} 520 C ${CX - 150} 470 ${CX - 188} 410 ${CX - 190} 320 C ${CX - 192} 210 ${CX - 120} 130 ${CX} 130 Z`;
  const tail = `<path d="M ${CX + 160} 700 Q ${CX + 250} 660 ${CX + 270} 730 Q ${CX + 290} 790 ${CX + 250} 850 Q ${CX + 240} 800 ${CX + 212} 800 Q ${CX + 220} 840 ${CX + 190} 870 Q ${CX + 200} 790 ${CX + 160} 770 Z" fill="${mane}" ${line(12)}/>`;
  // A top in the outfit colour (stripes if picked), under the head.
  const top = `<path d="M ${CX - 132} 560 Q ${CX - 186} 650 ${CX - 178} 700 L ${CX + 178} 700 Q ${CX + 186} 650 ${CX + 132} 560 Z" fill="${c.outfitColor}" ${line(12)}/>` +
    (c.outfit === 'stripes' ? [620, 660].map(y => `<path d="M ${CX - 170} ${y} L ${CX + 170} ${y}" stroke="#fff" stroke-width="12" opacity=".75"/>`).join('') : '') ;
  parts.body = L(CX - 300, 0, 600, 900, `
    ${tail}
    ${ear(-1)}${ear(1)}
    ${backLeg(-1)}${backLeg(1)}
    <path d="M ${CX - 120} 540 Q ${CX - 196} 640 ${CX - 184} 730 Q ${CX - 170} 820 ${CX} 820 Q ${CX + 170} 820 ${CX + 184} 730 Q ${CX + 196} 640 ${CX + 120} 540 Z" fill="${fur}" ${line(13)}/>
    <ellipse cx="${CX}" cy="720" rx="100" ry="76" fill="${belly}"/>
    ${top}
    <path d="${head}" fill="${fur}" ${line(14)}/>
    <path d="M ${CX - 118} 512 Q ${CX - 120} 446 ${CX} 440 Q ${CX + 120} 446 ${CX + 118} 512 Q ${CX + 110} 586 ${CX} 588 Q ${CX - 110} 586 ${CX - 118} 512 Z" fill="${snout}"/>
    <ellipse cx="${CX - 40}" cy="486" rx="11" ry="14" fill="${ink}"/><ellipse cx="${CX + 40}" cy="486" rx="11" ry="14" fill="${ink}"/>`);
  // Long mane flowing down one side of the neck, and a tail behind the body.
  parts.hairBack = L(CX - 300, 100, 600, 800, `
    <path d="M ${CX - 110} 160 Q ${CX - 220} 190 ${CX - 236} 300 Q ${CX - 276} 350 ${CX - 246} 410 Q ${CX - 282} 470 ${CX - 236} 520 Q ${CX - 252} 590 ${CX - 180} 620 L ${CX - 130} 420 Z" fill="${mane}" ${line(12)}/>`);
  // A big forelock swooping across the forehead to one side.
  parts.hairFront = L(CX - 170, 60, 340, 260, `
    <path d="M ${CX - 136} 214 Q ${CX - 150} 120 ${CX - 40} 100 Q ${CX + 70} 82 ${CX + 128} 156 Q ${CX + 160} 200 ${CX + 136} 262 Q ${CX + 108} 222 ${CX + 76} 224 Q ${CX + 86} 260 ${CX + 54} 284 Q ${CX + 36} 232 ${CX - 6} 214 Q ${CX - 60} 198 ${CX - 84} 238 Q ${CX - 118} 240 ${CX - 136} 214 Z" fill="${mane}" ${line(12)}/>
    <path d="M ${CX - 70} 150 Q ${CX} 124 ${CX + 64} 160 M ${CX - 40} 186 Q ${CX + 20} 166 ${CX + 80} 196" stroke="${maneHi}" stroke-width="8" fill="none" stroke-linecap="round"/>`);
  // Front feet poking out under the tummy (they wave), with dark hooves.
  const arm = (s: -1 | 1) => {
    const x = CX + s * 66, top = 740, bot = 880;
    const g = `<path d="M ${x - 34} ${top} L ${x - 34} ${bot - 14} Q ${x} ${bot + 10} ${x + 34} ${bot - 14} L ${x + 34} ${top} Q ${x} ${top - 20} ${x - 34} ${top} Z" fill="${fur}" ${line(12)}/>
      <path d="M ${x - 34} ${bot - 42} L ${x + 34} ${bot - 42} L ${x + 34} ${bot - 14} Q ${x} ${bot + 10} ${x - 34} ${bot - 14} Z" fill="${hoof}" ${line(10)}/>`;
    return L(x - 56, top - 30, 112, bot - top + 60, g);
  };
  parts.lHand = arm(-1); parts.rHand = arm(1);
  const [lw, lp, rw, rp] = dotEyes(CX, 330, 100, 17, fur, mix(c.eyeColor, ink, 0.45));
  Object.assign(parts, { lEyeWhite: lw, lPupil: lp, rEyeWhite: rw, rPupil: rp });
  const [lb, rb] = brows(CX, 272, 100);
  parts.lBrow = lb; parts.rBrow = rb;
  const mouth = (k: 1 | -1) => L(CX - 60, 500, 120, 70, `<path d="M ${CX - 30} ${528} Q ${CX} ${528 + 22 * k} ${CX + 30} ${528}" stroke="${ink}" stroke-width="9" fill="none" stroke-linecap="round"/>`);
  parts.smile = mouth(1); parts.frown = mouth(-1);
  if (c.blush !== 'none') parts.blush = blushLayer(CX, 390, 140, c.blushColor, c.blush);
  dressUp(c, parts, { HX: CX, HY: 330, rx: 186, ry: 200, ex: 100, ey: 330 });
  return fillMissing({ name: c.name || 'Pony', width: 1000, height: 1000, parts, extras: [], skin: fur, ink, blushRest: c.blush === 'none' ? 0 : 0.5 });
}

export function generateAnimal(c: CreatorConfig): DrawnRig | null {
  if (c.species === 'duck') return duck(c);
  if (c.species === 'horse') return horse(c);
  return null;
}
