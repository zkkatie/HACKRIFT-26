// Built-in original character "Mochi", authored as layers with the SAME names a drawn PSD uses
// (Body, L_hand, R_hand, L_eyewhite, R_eyewhite, L_blackpupil, R_blackpupil, L_eyebrow, R_eyebrow,
//  Smile, Frown, Pants, Pants Deco). It exercises the exact rig path an imported drawing takes.
import type { DrawnLayer, DrawnRig } from './types';
import { fillMissing } from './fillMissing';

const OUT = '#d9b894', INK = '#2b2b3a', SKIN = '#fff0dd';

function layer(x: number, y: number, w: number, h: number, body: string): DrawnLayer {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${w}" height="${h}">${body}</svg>`;
  return { url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, x, y, w, h };
}

const eyeWhite = (cx: number) =>
  `<ellipse cx="${cx}" cy="470" rx="52" ry="68" fill="#fff" stroke="${OUT}" stroke-width="5"/>`;
const pupil = (cx: number) =>
  `<ellipse cx="${cx}" cy="482" rx="24" ry="32" fill="${INK}"/><circle cx="${cx + 8}" cy="468" r="8" fill="#fff"/>`;
const hand = (cx: number, rot: number) =>
  `<ellipse cx="${cx}" cy="600" rx="70" ry="42" transform="rotate(${rot} ${cx} 600)" fill="${SKIN}" stroke="${OUT}" stroke-width="6"/>`;

export const PLACEHOLDER_RIG: DrawnRig = fillMissing({
  name: 'Mochi',
  width: 1000, height: 1000,
  skin: SKIN, ink: INK,
  extras: [],
  parts: {
    body: layer(170, 55, 660, 855, `
      <path d="M500 160 C690 160 800 330 815 560 C830 780 720 900 500 900 C280 900 170 780 185 560 C200 330 310 160 500 160 Z"
        fill="${SKIN}" stroke="${OUT}" stroke-width="7"/>
      <path d="M500 164 C498 140 500 118 508 98" stroke="#7fae8a" stroke-width="10" fill="none" stroke-linecap="round"/>
      <path d="M508 100 C530 66 585 62 600 78 C585 108 540 118 508 100 Z" fill="#a8d5b2" stroke="#7fae8a" stroke-width="5"/>`),
    lHand: layer(70, 520, 210, 150, hand(170, -32)),
    rHand: layer(720, 520, 210, 150, hand(830, 32)),
    lEyeWhite: layer(353, 397, 114, 146, eyeWhite(410)),
    rEyeWhite: layer(533, 397, 114, 146, eyeWhite(590)),
    lPupil: layer(394, 450, 48, 64, pupil(418)),
    rPupil: layer(574, 450, 48, 64, pupil(598)),
    lBrow: layer(360, 350, 100, 36, `<path d="M370 375 Q410 358 450 371" stroke="${INK}" stroke-width="13" fill="none" stroke-linecap="round"/>`),
    rBrow: layer(540, 350, 100, 36, `<path d="M550 371 Q590 358 630 375" stroke="${INK}" stroke-width="13" fill="none" stroke-linecap="round"/>`),
    smile: layer(445, 598, 110, 48, `<path d="M456 606 Q500 648 544 606" stroke="${INK}" stroke-width="12" fill="none" stroke-linecap="round"/>`),
    frown: layer(445, 596, 110, 48, `<path d="M456 638 Q500 598 544 638" stroke="${INK}" stroke-width="12" fill="none" stroke-linecap="round"/>`),
    pants: layer(198, 732, 604, 180, `
      <path d="M205 742 C330 792 670 792 795 742 C780 852 700 905 500 905 C300 905 220 852 205 742 Z"
        fill="#a9cbee" stroke="#7fa6d1" stroke-width="6"/>`),
    pantsDeco: layer(198, 732, 604, 180, `
      <path d="M222 790 C350 828 650 828 778 790" stroke="#fff" stroke-width="6" stroke-dasharray="4 14" stroke-linecap="round" fill="none"/>
      ${[[300, 850], [400, 868], [500, 874], [600, 868], [700, 850], [350, 815], [650, 815]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#e8f2fc"/>`).join('')}`),
  },
});
