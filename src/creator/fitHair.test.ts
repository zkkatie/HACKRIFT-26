import { describe, expect, it } from 'vitest';
import { outlineFromMask } from './headShape';
import { fitBeard, fitHair, fitHat } from './fitHair';
import { FACIAL_HAIR, HAIR, HATS } from './creatorConfig';

const W = 800, H = 900;
const heads = {
  pointy: (x: number, y: number) => { if (y < 80 || y > 820) return false; const t = (y - 80) / 740; return Math.abs(x - 400) < 300 * Math.sin(Math.PI * Math.min(1, t * 1.15)) * Math.pow(t, 0.55); },
  wide: (x: number, y: number) => ((x - 400) / 340) ** 2 + ((y - 330) / 190) ** 2 <= 1,
  round: (x: number, y: number) => ((x - 400) / 260) ** 2 + ((y - 400) / 260) ** 2 <= 1,
};
const lm = { pointy: 470, wide: 330, round: 420 };

describe('hair fitted to any head outline', () => {
  for (const [name, fn] of Object.entries(heads)) {
    const eyeY = lm[name as keyof typeof lm];
    const h = outlineFromMask(fn, W, H, (x, y) => ({ x, y }), y => y, { eyeY, gap: 110, cx: 400, hairlineRaw: eyeY - 70, mouthY: eyeY + 90 })!;
    it(`${name}: finds the head`, () => {
      expect(h).toBeTruthy();
      expect(h.top).toBeLessThan(h.hairline);
      expect(h.hairline).toBeLessThan(h.eyeY);
    });
    it(`${name}: every hairstyle, hat and beard builds`, () => {
      for (const s of HAIR) {
        const f = fitHair(h, s.id, '#6b4423');
        if (s.id !== 'bald') expect(f.hairFront, s.id).toBeTruthy();
        // Hair sits on the head: it reaches the head's real top.
        if (f.hairFront && s.id !== 'bald') expect(f.hairFront.y, s.id).toBeLessThanOrEqual(h.top + 1);
      }
      for (const s of HATS) if (s.id !== 'none') expect(fitHat(h, s.id, '#e86f5b')).toBeTruthy();
      for (const s of FACIAL_HAIR) if (s.id !== 'none') expect(fitBeard(h, s.id, '#333333', '#eeccaa')).toBeTruthy();
    });
  }
});

describe('fitted SVG is valid', () => {
  it('has no duplicate attributes (an invalid SVG would silently not draw)', () => {
    const fn = (x: number, y: number) => ((x - 400) / 260) ** 2 + ((y - 400) / 260) ** 2 <= 1;
    const h = outlineFromMask(fn, 800, 900, (x, y) => ({ x, y }), y => y, { eyeY: 420, gap: 110, cx: 400, hairlineRaw: 350, mouthY: 510 })!;
    const svgs = HAIR.flatMap(s => Object.values(fitHair(h, s.id, '#6b4423')).filter(Boolean).map(l => decodeURIComponent(l!.url.split(',')[1])));
    for (const svg of svgs) for (const tag of svg.match(/<[a-z]+ [^>]*>/g) ?? []) {
      const names = [...tag.matchAll(/ ([a-z-]+)="/g)].map(m => m[1]);
      expect(new Set(names).size, tag.slice(0, 80)).toBe(names.length);
    }
  });
});
