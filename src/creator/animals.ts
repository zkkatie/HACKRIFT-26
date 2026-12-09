// Animal villagers for the avatar studio: a round chick-duck and a little pony, drawn in a sticker style
// (thick soft-brown outline, flat colours, tiny limbs). Original drawings, built as the same rig layers as
// everything else, so they blink, look around, smile, frown, blush, wave and go 3D.
import type { DrawnLayer, DrawnRig } from '../drawn/types';
import { fillMissing } from '../drawn/fillMissing';
import { svgLayer as L } from '../drawn/svgLayer';
import type { CreatorConfig } from './creatorConfig';

const mix = (hex: string, to: string, t: number) => {
  const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('');
};
const OUT = '#5a3a28';                       // the soft dark-brown outline
const line = (w = 13) => `stroke="${OUT}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const ink = '#3b2418';

/** Dot eyes with a shine; the white layer is just a soft rim so the rig's eyelids have something to close over. */
function dotEyes(cx: number, cy: number, dx: number, r: number, fur: string): [DrawnLayer, DrawnLayer, DrawnLayer, DrawnLayer] {
  const one = (x: number): [DrawnLayer, DrawnLayer] => [
    L(x - r * 1.6, cy - r * 1.9, r * 3.2, r * 3.8, `<ellipse cx="${x}" cy="${cy}" rx="${r * 1.15}" ry="${r * 1.4}" fill="${mix(fur, '#ffffff', 0.5)}"/>`),
    L(x - r * 1.2, cy - r * 1.5, r * 2.4, r * 3, `<ellipse cx="${x}" cy="${cy}" rx="${r}" ry="${r * 1.22}" fill="${ink}"/><circle cx="${x + r * 0.35}" cy="${cy - r * 0.45}" r="${r * 0.32}" fill="#fff"/>`),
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
  const [lw, lp, rw, rp] = dotEyes(CX, CY - 80, 120, 22, fur);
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
  return fillMissing({ name: c.name || 'Duckie', width: 1000, height: 1000, parts, extras: [], skin: fur, ink, blushRest: c.blush === 'none' ? 0 : 0.5 });
}

function horse(c: CreatorConfig): DrawnRig {
  const fur = c.skin, muzzle = mix(fur, '#fff3df', 0.55), inner = mix(fur, '#ffe1cc', 0.5);
  const mane = c.hairColor, hoof = c.shoeColor;
  const CX = 500, HY = 330;
  const parts: DrawnRig['parts'] = {};
  // Body and legs (front view, sitting up like a toy), then the big head on top.
  const leg = (s: number) => `<path d="M ${CX + s * 70 - 42} ${720} L ${CX + s * 70 - 42} ${820} Q ${CX + s * 70} ${834} ${CX + s * 70 + 42} ${820} L ${CX + s * 70 + 42} ${720} Z" fill="${fur}" ${line(12)}/>
    <path d="M ${CX + s * 70 - 42} ${800} L ${CX + s * 70 + 42} ${800} L ${CX + s * 70 + 42} ${822} Q ${CX + s * 70} ${838} ${CX + s * 70 - 42} ${822} Z" fill="${hoof}" ${line(10)}/>`;
  const ear = (s: number) => `<path d="M ${CX + s * 120} ${HY - 150} Q ${CX + s * 150} ${HY - 300} ${CX + s * 196} ${HY - 250} Q ${CX + s * 214} ${HY - 180} ${CX + s * 190} ${HY - 120} Z" fill="${fur}" ${line(12)}/>
    <path d="M ${CX + s * 146} ${HY - 160} Q ${CX + s * 160} ${HY - 250} ${CX + s * 188} ${HY - 224} Q ${CX + s * 196} ${HY - 180} ${CX + s * 182} ${HY - 140} Z" fill="${inner}"/>`;
  const head = `M ${CX} ${HY - 210} C ${CX + 170} ${HY - 210} ${CX + 230} ${HY - 110} ${CX + 226} ${HY + 20} C ${CX + 222} ${HY + 130} ${CX + 170} ${HY + 200} ${CX} ${HY + 200}
    C ${CX - 170} ${HY + 200} ${CX - 222} ${HY + 130} ${CX - 226} ${HY + 20} C ${CX - 230} ${HY - 110} ${CX - 170} ${HY - 210} ${CX} ${HY - 210} Z`;
  parts.body = L(CX - 290, HY - 320, 580, 860, `
    ${ear(-1)}${ear(1)}
    <path d="M ${CX - 150} ${HY + 170} Q ${CX - 170} ${730} ${CX - 120} ${740} L ${CX + 120} ${740} Q ${CX + 170} ${730} ${CX + 150} ${HY + 170} Z" fill="${fur}" ${line(13)}/>
    ${leg(-1)}${leg(1)}
    <path d="${head}" fill="${fur}" ${line(14)}/>
    <path d="M ${CX - 14} ${HY - 150} Q ${CX} ${HY - 160} ${CX + 14} ${HY - 150} L ${CX + 34} ${HY + 40} Q ${CX} ${HY + 60} ${CX - 34} ${HY + 40} Z" fill="${muzzle}" opacity=".95"/>
    <ellipse cx="${CX}" cy="${HY + 105}" rx="${178}" ry="${98}" fill="${muzzle}" ${line(13)}/>
    <ellipse cx="${CX - 62}" cy="${HY + 80}" rx="13" ry="16" fill="${ink}"/><ellipse cx="${CX + 62}" cy="${HY + 80}" rx="13" ry="16" fill="${ink}"/>`);
  // Mane down one side and a tail (behind), and a tufty forelock on top (in front): the "hair".
  parts.hairBack = L(CX - 330, HY - 260, 680, 900, `
    <path d="M ${CX + 120} ${610} Q ${CX + 250} ${560} ${CX + 280} ${650} Q ${CX + 300} ${720} ${CX + 250} ${760} Q ${CX + 262} ${700} ${CX + 220} ${690} Q ${CX + 230} ${730} ${CX + 196} ${750} Q ${CX + 206} ${680} ${CX + 120} ${670} Z" fill="${mane}" ${line(12)}/>
    <path d="M ${CX + 190} ${HY - 140} Q ${CX + 300} ${HY - 90} ${CX + 270} ${HY} Q ${CX + 310} ${HY + 50} ${CX + 260} ${HY + 110} Q ${CX + 290} ${HY + 170} ${CX + 220} ${HY + 200} L ${CX + 200} ${HY} Z" fill="${mane}" ${line(12)}/>`);
  parts.hairFront = L(CX - 160, HY - 300, 320, 220, `
    <path d="M ${CX - 80} ${HY - 170} Q ${CX - 96} ${HY - 240} ${CX - 30} ${HY - 246} Q ${CX} ${HY - 286} ${CX + 40} ${HY - 248} Q ${CX + 100} ${HY - 240} ${CX + 82} ${HY - 176}
      Q ${CX + 60} ${HY - 140} ${CX + 36} ${HY - 160} Q ${CX + 14} ${HY - 120} ${CX - 8} ${HY - 152} Q ${CX - 40} ${HY - 126} ${CX - 52} ${HY - 160} Q ${CX - 74} ${HY - 140} ${CX - 80} ${HY - 170} Z" fill="${mane}" ${line(12)}/>`);
  // Front legs as little arms (so it can wave), with hooves.
  const arm = (s: -1 | 1) => {
    const sx = CX + s * 140, top = HY + 230;
    const g = `<path d="M ${sx - 30} ${top} L ${sx - 30} ${top + 120} Q ${sx} ${top + 134} ${sx + 30} ${top + 120} L ${sx + 30} ${top} Z" fill="${fur}" ${line(12)}/>
      <path d="M ${sx - 30} ${top + 100} L ${sx + 30} ${top + 100} L ${sx + 30} ${top + 122} Q ${sx} ${top + 136} ${sx - 30} ${top + 122} Z" fill="${hoof}" ${line(9)}/>`;
    return s < 0 ? L(sx - 60, top - 40, 100, 200, g) : L(sx - 40, top - 40, 100, 200, g);
  };
  parts.lHand = arm(-1); parts.rHand = arm(1);
  const [lw, lp, rw, rp] = dotEyes(CX, HY - 50, 105, 20, fur);
  Object.assign(parts, { lEyeWhite: lw, lPupil: lp, rEyeWhite: rw, rPupil: rp });
  const [lb, rb] = brows(CX, HY - 115, 105);
  parts.lBrow = lb; parts.rBrow = rb;
  const mouth = (k: 1 | -1) => L(CX - 70, HY + 100, 140, 80, `<path d="M ${CX - 44} ${HY + 130} Q ${CX} ${HY + 130 + 30 * k} ${CX + 44} ${HY + 130}" stroke="${ink}" stroke-width="10" fill="none" stroke-linecap="round"/>`);
  parts.smile = mouth(1); parts.frown = mouth(-1);
  if (c.blush !== 'none') parts.blush = blushLayer(CX, HY + 20, 175, c.blushColor, c.blush);
  return fillMissing({ name: c.name || 'Pony', width: 1000, height: 1000, parts, extras: [], skin: fur, ink, blushRest: c.blush === 'none' ? 0 : 0.5 });
}

export function generateAnimal(c: CreatorConfig): DrawnRig | null {
  if (c.species === 'duck') return duck(c);
  if (c.species === 'horse') return horse(c);
  return null;
}
