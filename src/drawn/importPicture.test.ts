import { describe, expect, it } from 'vitest';
import { removeBackground } from './importPicture';

describe('removeBackground', () => {
  it('clears the white surround but keeps the subject', () => {
    const w = 20, h = 20, d = new Uint8ClampedArray(w * h * 4).fill(255);
    for (let y = 6; y < 14; y++) for (let x = 6; x < 14; x++) d.set([200, 80, 80, 255], (y * w + x) * 4);
    removeBackground(d, w, h);
    expect(d[(0 * w + 0) * 4 + 3]).toBe(0);
    expect(d[(10 * w + 10) * 4 + 3]).toBe(255);
  });
});
