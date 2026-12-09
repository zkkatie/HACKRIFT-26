// "Hallucinates" the layers a drawing is missing so every character can blush, frown, get angry and cry.
// Everything is placed from the eyes (the one thing almost every face has) and coloured from the skin.
import type { DrawnLayer, DrawnRig, Part } from './types';
import { center } from './rigMath';
import { svgLayer } from './svgLayer';

const mix = (hex: string, to: string, t: number) => {
  const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('');
};

/** Flip a layer upside down (a smile becomes a frown). */
function flipped(l: DrawnLayer): DrawnLayer {
  return svgLayer(l.x, l.y, l.w, l.h,
    `<image href="${l.url.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}" x="${l.x}" y="${l.y}" width="${l.w}" height="${l.h}" preserveAspectRatio="none" transform="translate(0 ${2 * l.y + l.h}) scale(1 -1)"/>`);
}

export function fillMissing(rig: DrawnRig): DrawnRig {
  const p = { ...rig.parts };
  const made: Part[] = [];
  const le = p.lEyeWhite ?? p.lPupil, re = p.rEyeWhite ?? p.rPupil;
  if (!le || !re) return rig; // no face to work from (e.g. a single photo)

  const L = center(le), R = center(re);
  const gap = Math.max(20, R.x - L.x), eyeH = Math.max(le.h, re.h), eyeW = Math.max(le.w, re.w);
  const cx = (L.x + R.x) / 2, eyeY = (L.y + R.y) / 2;
  const stroke = Math.max(3, gap * 0.045);
  const ink = rig.ink;
  const add = (part: Part, l: DrawnLayer) => { p[part] = l; made.push(part); };

  // Pupils inside the eye whites.
  for (const [part, eye] of [['lPupil', p.lEyeWhite], ['rPupil', p.rEyeWhite]] as const) {
    if (!p[part] && eye) {
      const c = center(eye), rx = eye.w * 0.24, ry = eye.h * 0.3;
      add(part, svgLayer(c.x - rx, c.y - ry, rx * 2, ry * 2, `<ellipse cx="${c.x}" cy="${c.y}" rx="${rx}" ry="${ry}" fill="${ink}"/><circle cx="${c.x + rx * 0.35}" cy="${c.y - ry * 0.4}" r="${rx * 0.3}" fill="#fff"/>`));
    }
  }
  // Brows.
  for (const [part, c, dir] of [['lBrow', L, -1], ['rBrow', R, 1]] as const) {
    if (!p[part]) {
      const w = eyeW * 1.05, y = c.y - eyeH * 0.85;
      add(part, svgLayer(c.x - w / 2 - stroke, y - stroke * 3, w + stroke * 2, stroke * 6,
        `<path d="M ${c.x - w / 2} ${y + (dir < 0 ? stroke : 0)} Q ${c.x} ${y - stroke * 1.6} ${c.x + w / 2} ${y + (dir > 0 ? stroke : 0)}" stroke="${ink}" stroke-width="${stroke * 1.1}" fill="none" stroke-linecap="round"/>`));
    }
  }
  // Mouth: make a smile/frown pair from whatever exists.
  const mouthY = eyeY + gap * 0.95, mw = gap * 0.55;
  if (!p.smile && !p.frown && !p.mouth) {
    add('smile', svgLayer(cx - mw / 2 - stroke, mouthY - stroke * 2, mw + stroke * 2, mw * 0.4 + stroke * 2,
      `<path d="M ${cx - mw / 2} ${mouthY} Q ${cx} ${mouthY + mw * 0.45} ${cx + mw / 2} ${mouthY}" stroke="${ink}" stroke-width="${stroke}" fill="none" stroke-linecap="round"/>`));
  }
  if (!p.frown && (p.smile || p.mouth)) add('frown', flipped((p.smile ?? p.mouth)!));
  if (!p.smile && p.frown) add('smile', flipped(p.frown));

  // Blush under each eye, tinted from the skin.
  if (!p.blush) {
    const rx = eyeW * 0.6, ry = eyeH * 0.28, by = eyeY + eyeH * 0.75, tint = mix(rig.skin, '#ff6f86', 0.55);
    const x0 = L.x - gap * 0.18 - rx, x1 = R.x + gap * 0.18 + rx;
    add('blush', svgLayer(x0, by - ry, x1 - x0, ry * 2,
      `<ellipse cx="${L.x - gap * 0.18}" cy="${by}" rx="${rx}" ry="${ry}" fill="${tint}" opacity=".7"/><ellipse cx="${R.x + gap * 0.18}" cy="${by}" rx="${rx}" ry="${ry}" fill="${tint}" opacity=".7"/>`));
  }
  // Anger mark: the classic cartoon "pop" by the temple.
  if (!p.angry) {
    const s = gap * 0.32, ax = R.x + eyeW * 0.9, ay = eyeY - eyeH * 1.4, red = '#e0453a';
    const arm = (rot: number) => `<path d="M ${-s * 0.15} ${-s * 0.5} Q ${-s * 0.15} ${-s * 0.15} ${-s * 0.5} ${-s * 0.15}" transform="rotate(${rot})" stroke="${red}" stroke-width="${stroke * 1.3}" fill="none" stroke-linecap="round"/>`;
    add('angry', svgLayer(ax - s * 0.6, ay - s * 0.6, s * 1.2, s * 1.2, `<g transform="translate(${ax} ${ay})">${[0, 90, 180, 270].map(arm).join('')}</g>`));
  }
  // Tears from the outer corner of each eye.
  if (!p.tears) {
    const tw = eyeW * 0.28, th = eyeH * 0.9, ty = eyeY + eyeH * 0.35, blue = '#7fc2f0';
    const drop = (x: number) => `<path d="M ${x} ${ty} C ${x - tw} ${ty + th * 0.6} ${x - tw * 0.6} ${ty + th} ${x} ${ty + th} C ${x + tw * 0.6} ${ty + th} ${x + tw} ${ty + th * 0.6} ${x} ${ty} Z" fill="${blue}" stroke="#fff" stroke-width="${stroke * 0.5}"/>`;
    const lx = L.x - eyeW * 0.35, rx = R.x + eyeW * 0.35;
    add('tears', svgLayer(lx - tw * 1.2, ty - 4, rx - lx + tw * 2.4, th * 1.4, drop(lx) + drop(rx)));
  }

  return made.length ? { ...rig, parts: p, generated: [...(rig.generated ?? []), ...made] } : rig;
}
