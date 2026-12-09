import { describe, expect, it } from 'vitest';
import { PLACEHOLDER_RIG } from '../drawn/placeholder';
import { dressDrawing, faceFrame, sanitizeEdits } from './dress';
import { center } from '../drawn/rigMath';

describe('dressing an uploaded drawing', () => {
  it('no edits keeps the drawing as it is', () => {
    expect(dressDrawing(PLACEHOLDER_RIG, {})).toBe(PLACEHOLDER_RIG);
  });
  it('adds hair, glasses and a beard centred on the drawing\'s face', () => {
    const r = dressDrawing(PLACEHOLDER_RIG, { hair: 'bun', glasses: 'round', facialHair: 'beard' });
    const f = faceFrame(PLACEHOLDER_RIG);
    expect(r.parts.hairFront).toBeTruthy();
    expect(Math.abs(center(r.parts.glasses!).x - f.cx)).toBeLessThan(5);
    expect(r.extras.length).toBe(PLACEHOLDER_RIG.extras.length + 1);
    expect(r.parts.body).toBe(PLACEHOLDER_RIG.parts.body); // the drawing's art is untouched
  });
  it('can replace the eyes and still blink', () => {
    const r = dressDrawing(PLACEHOLDER_RIG, { eyes: 'sparkle' });
    expect(r.parts.lEyeWhite).not.toBe(PLACEHOLDER_RIG.parts.lEyeWhite);
    expect(r.parts.lPupil).toBeTruthy();
  });
  it('cleans stored edits', () => {
    expect(sanitizeEdits({ hair: 'nope', glasses: 'round', body: 'round' })).toEqual({ hair: 'bob', glasses: 'round' });
  });
});
