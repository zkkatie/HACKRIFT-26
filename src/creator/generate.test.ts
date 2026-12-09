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

describe('animal villagers', () => {
  it('horse and duck presets draw, keep their species, and older configs stay human', () => {
    const pony = PRESETS.find(p => p.name === 'Pony')!, duck = PRESETS.find(p => p.name === 'Duckie')!;
    expect(sanitizeCreator(pony)?.species).toBe('horse');
    expect(sanitizeCreator(duck)?.species).toBe('duck');
    expect(sanitizeCreator({ ...pony, species: 'dragon' })?.species).toBeUndefined();
    const h = generateRig(pony), d = generateRig(duck);
    expect(h.parts.hairBack).toBeDefined(); // mane and tail
    expect(d.parts.body!.url).toContain('f29a3a'); // the beak
    for (const r of [h, d]) for (const k of ['lEyeWhite', 'lPupil', 'rPupil', 'smile', 'frown', 'lHand', 'rHand'] as const) expect(r.parts[k]).toBeDefined();
    expect(d.extras.length).toBe(0); // no beard on a duck
  });
});

describe('animal villagers can be dressed up', () => {
  it('wear hairstyles, glasses and hats from the studio', () => {
    for (const species of ['horse', 'duck'] as const) {
      const base = PRESETS.find(p => p.species === species)!;
      const plain = generateRig(base), styled = generateRig({ ...base, hair: 'bun', glasses: 'round', hat: 'beanie' });
      expect(styled.parts.hairFront!.url).not.toBe(plain.parts.hairFront!.url);
      expect(styled.parts.glasses).toBeDefined();
      expect(styled.parts.hat).toBeDefined();
    }
  });
  it('keeps a voice choice, and old saves default to none', () => {
    expect(sanitizeCreator({ ...PRESETS[0], voice: "male" })?.voice).toBe('male');
    expect(sanitizeCreator({ ...PRESETS[2], voice: "robot" as never })?.voice).toBeUndefined();
  });
});
