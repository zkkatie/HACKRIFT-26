import { describe, expect, it } from 'vitest';
import { NEUTRAL_FRAME } from '../contracts';
import { armAngle, lid, mouthCurve, mouthScaleY, pupilOffset } from './rigMath';
import { partFor } from './types';

const f = (p: Partial<typeof NEUTRAL_FRAME>) => ({ ...NEUTRAL_FRAME, faceFound: true, ...p });

describe('drawn rig maths', () => {
  it('maps PSD layer names', () => {
    expect(partFor('L_blackpupil')).toBe('lPupil');
    expect(partFor('Smile ')).toBe('smile');
    expect(partFor('Pants Deco')).toBe('pantsDeco');
    expect(partFor('Layer 18')).toBeNull();
  });
  it('lids follow blinks with a dead zone', () => {
    expect(lid(0)).toBe(0);
    expect(lid(1)).toBe(1);
  });
  it('smile and frown pick the mouth', () => {
    expect(mouthCurve(f({ smile: 1 }))).toBe(1);
    expect(mouthCurve(f({ browDown: 1 }))).toBeLessThan(0);
    expect(mouthScaleY(0)).toBeGreaterThan(0);
  });
  it('pupils follow gaze inside the eye', () => {
    const eye = { url: '', x: 0, y: 0, w: 100, h: 200 };
    expect(pupilOffset(f({ gazeX: 1 }), eye).dx).toBeGreaterThan(0);
    expect(pupilOffset(f({ gazeY: 1 }), eye).dy).toBeLessThan(0);
  });
  it('waving lifts the arm', () => {
    expect(Math.abs(armAngle('r', undefined, 0, true))).toBeGreaterThan(15);
  });
});
