import { describe, expect, it } from 'vitest';
import { fillMissing } from './fillMissing';
import type { DrawnRig } from './types';

const eyesOnly: DrawnRig = {
  name: 't', width: 100, height: 100, skin: '#f0c8a8', ink: '#222222', extras: [],
  parts: {
    body: { url: '', x: 0, y: 0, w: 100, h: 100 },
    lEyeWhite: { url: '', x: 30, y: 40, w: 10, h: 12 },
    rEyeWhite: { url: '', x: 60, y: 40, w: 10, h: 12 },
  },
};

describe('fillMissing', () => {
  it('generates every expression layer a face needs', () => {
    const r = fillMissing(eyesOnly);
    for (const part of ['lPupil', 'rPupil', 'lBrow', 'rBrow', 'smile', 'frown', 'blush', 'angry', 'tears'] as const) expect(r.parts[part]).toBeTruthy();
    expect(r.generated).toContain('blush');
  });
  it('keeps what the artist drew', () => {
    const blush = { url: 'mine', x: 1, y: 1, w: 1, h: 1 };
    expect(fillMissing({ ...eyesOnly, parts: { ...eyesOnly.parts, blush } }).parts.blush).toBe(blush);
  });
  it('leaves a face-less picture alone', () => {
    const pic = { ...eyesOnly, parts: { body: eyesOnly.parts.body } };
    expect(fillMissing(pic)).toBe(pic);
  });
});
