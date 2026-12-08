// P1: cheap lighting check. Bad light is the #1 cause of wonky tracking (and glasses glare is worse
// with a bright window behind you). Samples a tiny 32x24 copy of the camera image about once a second.

export type Lighting = 'ok' | 'dark' | 'backlit' | 'unknown';

export const LIGHTING_HINT: Record<Lighting, string | null> = {
  ok: null,
  unknown: null,
  dark: 'Too dark for good tracking. Face a lamp or window.',
  backlit: 'Bright light behind you. Turn so the light is on your face, not behind it.',
};

/** Pure decision from average brightness (0..255) of the centre (face) and the border (background). */
export function assessLighting(center: number, edges: number): Lighting {
  if (center < 55) return 'dark';
  if (edges - center > 60 && edges > 170) return 'backlit';
  return 'ok';
}

const W = 32, H = 24;
let canvas: HTMLCanvasElement | null = null;

export function measureLighting(video: HTMLVideoElement): Lighting {
  try {
    canvas ??= Object.assign(document.createElement('canvas'), { width: W, height: H });
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return 'unknown';
    ctx.drawImage(video, 0, 0, W, H);
    const px = ctx.getImageData(0, 0, W, H).data;
    let c = 0, cn = 0, e = 0, en = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const luma = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
        const inCenter = x > W * 0.3 && x < W * 0.7 && y > H * 0.2 && y < H * 0.8;
        if (inCenter) { c += luma; cn++; } else { e += luma; en++; }
      }
    }
    return assessLighting(c / cn, e / en);
  } catch {
    return 'unknown';
  }
}
