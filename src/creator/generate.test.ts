import { describe, expect, it } from 'vitest';
import { BODY, DEFAULT_CREATOR, EYES, FACE, HAIR, PRESETS, randomCreator, sanitizeCreator } from './creatorConfig';
import { generateRig } from './generate';

describe('avatar generator', () => {
  it('every hair, eye, face and body option produces a full rig', () => {
    for (const hair of HAIR) for (const eyes of EYES) {
      const r = generateRig({ ...PRESETS[0], hair: hair.id, eyes: eyes.id });
      for (const part of ['body', 'lEyeWhite', 'rPupil', 'lBrow', 'smile', 'frown', 'blush', 'angry', 'tears', 'lHand'] as const) expect(r.parts[part], `${hair.id}/${eyes.id} ${part}`).toBeTruthy();
    }
    for (const face of FACE) for (const body of BODY) expect(generateRig({ ...PRESETS[0], face: face.id, body: body.id }).parts.body).toBeTruthy();
  });
  it('includes the look-alike characters as presets', () => {
    expect(PRESETS.map(p => p.name)).toEqual(expect.arrayContaining(['Asri', 'Shri']));
    expect(generateRig(PRESETS.find(p => p.name === 'Asri')!).extras.length).toBe(1); // beard
  });
  it('random avatars are valid', () => {
    for (let i = 0; i < 30; i++) expect(sanitizeCreator(randomCreator())).not.toBeNull();
  });
  it('rejects junk from a call', () => {
    const c = sanitizeCreator({ hair: '<script>', skin: 'red', name: 42 })!;
    expect(c.hair).toBe(DEFAULT_CREATOR.hair);
    expect(c.skin).toMatch(/^#/);
  });
});
