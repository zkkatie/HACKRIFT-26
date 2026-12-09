// Options for the built-in avatar studio. Small and JSON-safe, so it can be saved and sent over calls.

export type BodyType = 'slim' | 'average' | 'round' | 'broad';
export type FaceShape = 'round' | 'oval' | 'square' | 'heart';
export type EyeShape = 'round' | 'almond' | 'sleepy' | 'sparkle' | 'cat' | 'dot';
export type BrowStyle = 'soft' | 'straight' | 'thick' | 'arched';
export type MouthStyle = 'small' | 'wide' | 'cat';
export type HairStyle = 'short' | 'sidepart' | 'bob' | 'long' | 'bun' | 'ponytail' | 'curly' | 'afro' | 'braids' | 'spiky' | 'buzz' | 'bald';
export type BlushStyle = 'none' | 'soft' | 'round' | 'lines';
export type Outfit = 'tee' | 'stripes' | 'hoodie' | 'cardigan' | 'collar';
export type Glasses = 'none' | 'round' | 'square' | 'goggles';
export type FacialHair = 'none' | 'stubble' | 'mustache' | 'goatee' | 'beard';
export type Hat = 'none' | 'beanie' | 'cap';
/** Person, or an Animal Crossing-style animal villager. */
export type Species = 'human' | 'horse' | 'duck';
export type VoiceGender = 'female' | 'male';

export interface CreatorConfig {
  name: string;
  body: BodyType; face: FaceShape; skin: string;
  eyes: EyeShape; eyeColor: string; lashes: boolean;
  brows: BrowStyle; mouth: MouthStyle;
  hair: HairStyle; hairColor: string;
  blush: BlushStyle; blushColor: string;
  outfit: Outfit; outfitColor: string; pantsColor: string; shoeColor: string;
  glasses: Glasses; hat: Hat; hatColor: string;
  facialHair: FacialHair;
  /** Missing means 'human' (older saved avatars). */
  species?: Species;
  /** The voice the pet speaks with in the help chat. Missing means 'female'. */
  voice?: VoiceGender;
}

type Opt<T extends string> = { id: T; label: string };
export const BODY: Opt<BodyType>[] = [{ id: 'slim', label: 'Slim' }, { id: 'average', label: 'Average' }, { id: 'round', label: 'Round' }, { id: 'broad', label: 'Broad' }];
export const FACE: Opt<FaceShape>[] = [{ id: 'round', label: 'Round' }, { id: 'oval', label: 'Oval' }, { id: 'square', label: 'Square' }, { id: 'heart', label: 'Heart' }];
export const EYES: Opt<EyeShape>[] = [{ id: 'round', label: 'Round' }, { id: 'almond', label: 'Almond' }, { id: 'sleepy', label: 'Sleepy' }, { id: 'sparkle', label: 'Sparkle' }, { id: 'cat', label: 'Cat' }, { id: 'dot', label: 'Dot' }];
export const BROWS: Opt<BrowStyle>[] = [{ id: 'soft', label: 'Soft' }, { id: 'straight', label: 'Straight' }, { id: 'thick', label: 'Thick' }, { id: 'arched', label: 'Arched' }];
export const MOUTHS: Opt<MouthStyle>[] = [{ id: 'small', label: 'Small' }, { id: 'wide', label: 'Wide' }, { id: 'cat', label: 'Cat' }];
export const HAIR: Opt<HairStyle>[] = [
  { id: 'short', label: 'Short' }, { id: 'sidepart', label: 'Side part' }, { id: 'bob', label: 'Bob' }, { id: 'long', label: 'Long' },
  { id: 'bun', label: 'Bun' }, { id: 'ponytail', label: 'Ponytail' }, { id: 'curly', label: 'Curly' }, { id: 'afro', label: 'Afro' },
  { id: 'braids', label: 'Braids' }, { id: 'spiky', label: 'Spiky' }, { id: 'buzz', label: 'Buzz' }, { id: 'bald', label: 'Bald' },
];
export const BLUSH: Opt<BlushStyle>[] = [{ id: 'none', label: 'None' }, { id: 'soft', label: 'Soft' }, { id: 'round', label: 'Round' }, { id: 'lines', label: 'Lines' }];
export const OUTFIT: Opt<Outfit>[] = [{ id: 'tee', label: 'T-shirt' }, { id: 'stripes', label: 'Stripes' }, { id: 'hoodie', label: 'Hoodie' }, { id: 'cardigan', label: 'Cardigan' }, { id: 'collar', label: 'Collar' }];
export const GLASSES: Opt<Glasses>[] = [{ id: 'none', label: 'None' }, { id: 'round', label: 'Round' }, { id: 'square', label: 'Square' }, { id: 'goggles', label: 'Goggles' }];
export const FACIAL_HAIR: Opt<FacialHair>[] = [{ id: 'none', label: 'None' }, { id: 'stubble', label: 'Stubble' }, { id: 'mustache', label: 'Moustache' }, { id: 'goatee', label: 'Goatee' }, { id: 'beard', label: 'Beard' }];
export const SPECIES: Opt<Species>[] = [{ id: 'human', label: 'Person' }, { id: 'horse', label: 'Horse' }, { id: 'duck', label: 'Duck' }];
export const VOICE_GENDERS: Opt<VoiceGender>[] = [{ id: 'female', label: 'Female' }, { id: 'male', label: 'Male' }];
export const HATS: Opt<Hat>[] = [{ id: 'none', label: 'None' }, { id: 'beanie', label: 'Beanie' }, { id: 'cap', label: 'Cap' }];

export const SKIN = ['#fde3cf', '#f6d1b4', '#eab994', '#d9a27a', '#c08458', '#9c6640', '#7a4b2c', '#5a3520'];
export const HAIR_COLORS = ['#1e1a19', '#3d2a1f', '#6b4423', '#9a5a2e', '#c98f4f', '#e3c27e', '#b8b8bc', '#eeeeec', '#e9a1b8', '#8fb4e6'];
export const EYE_COLORS = ['#2a2321', '#5b3a24', '#7a5a2e', '#3a6c9e', '#3f7d58', '#6b5a8e'];
export const BLUSH_COLORS = ['#ff9eb0', '#ffb08a', '#f47e7e', '#e98fc4', '#ffc4a3'];
export const OUTFIT_COLORS = ['#a9cbee', '#cfe3c4', '#f6d6a8', '#f2b8b0', '#d4c6ee', '#f4efe6', '#4b6584', '#2f3542'];
export const PANTS_COLORS = ['#4b6584', '#3d4a5c', '#8a6f5a', '#c9b79c', '#6f8f72', '#a9cbee'];
export const SHOE_COLORS = ['#f4efe6', '#2f3542', '#e86f5b', '#9fc6e7', '#c98f4f'];
export const HAT_COLORS = ['#e86f5b', '#4b6584', '#f2c94c', '#9fc6e7', '#2f3542'];

export const DEFAULT_CREATOR: CreatorConfig = {
  name: 'Sunny', body: 'average', face: 'round', skin: SKIN[2],
  eyes: 'round', eyeColor: EYE_COLORS[1], lashes: false, brows: 'soft', mouth: 'small',
  hair: 'bob', hairColor: HAIR_COLORS[2], blush: 'soft', blushColor: BLUSH_COLORS[0],
  outfit: 'cardigan', outfitColor: OUTFIT_COLORS[0], pantsColor: '#4b6584', shoeColor: '#f4efe6', glasses: 'none', hat: 'none', hatColor: HAT_COLORS[0], facialHair: 'none',
};

export const PRESETS: CreatorConfig[] = [
  // Asri and Shri came from the look-alike editor; redrawn here in the studio's style.
  { ...DEFAULT_CREATOR, name: 'Asri', voice: 'male', face: 'round', skin: '#b07850', eyes: 'dot', hair: 'bun', hairColor: '#1d1a18', brows: 'thick',
    facialHair: 'beard', glasses: 'goggles', outfit: 'stripes', outfitColor: '#2f3542', pantsColor: '#3d4a5c', shoeColor: '#2f3542', blush: 'none', body: 'average' },
  { ...DEFAULT_CREATOR, name: 'Shri', voice: 'male', face: 'oval', skin: '#8d5a3b', eyes: 'round', eyeColor: '#2a2321', hair: 'curly', hairColor: '#1d1a18', brows: 'straight',
    facialHair: 'stubble', outfit: 'tee', outfitColor: '#e48a7a', pantsColor: '#4b6584', blush: 'soft', blushColor: '#f47e7e', body: 'slim' },
  DEFAULT_CREATOR,
  { ...DEFAULT_CREATOR, name: 'Grandma Mei', face: 'oval', skin: SKIN[1], eyes: 'sleepy', hair: 'bun', hairColor: HAIR_COLORS[7], glasses: 'round', outfit: 'cardigan', outfitColor: OUTFIT_COLORS[4], blush: 'round', body: 'round' },
  { ...DEFAULT_CREATOR, name: 'Uncle Raj', voice: 'male', face: 'square', skin: SKIN[5], eyes: 'almond', hair: 'sidepart', hairColor: HAIR_COLORS[6], brows: 'thick', glasses: 'square', outfit: 'collar', outfitColor: OUTFIT_COLORS[5], blush: 'none', body: 'broad', mouth: 'wide' },
  { ...DEFAULT_CREATOR, name: 'Ari', face: 'heart', skin: SKIN[3], eyes: 'sparkle', lashes: true, hair: 'ponytail', hairColor: HAIR_COLORS[0], outfit: 'hoodie', outfitColor: OUTFIT_COLORS[1], blush: 'lines', blushColor: BLUSH_COLORS[1], body: 'slim', pantsColor: '#3d4a5c' },
  // Animal villagers, chibi and round like Animal Crossing (original designs).
  { ...DEFAULT_CREATOR, name: 'Pony', species: 'horse', face: 'oval', skin: '#efcf9c', eyes: 'dot', hair: 'short', hairColor: '#7a4e32', brows: 'soft', blush: 'soft', blushColor: '#f4a3a0',
    outfit: 'hoodie', outfitColor: '#a9cbee', pantsColor: '#4b6584', shoeColor: '#6e4a34', body: 'average', mouth: 'small' },
  { ...DEFAULT_CREATOR, name: 'Duckie', species: 'duck', face: 'round', skin: '#ffe07a', eyes: 'dot', hair: 'short', hairColor: '#e9a13b', brows: 'soft', blush: 'round', blushColor: '#ff9eb0',
    outfit: 'tee', outfitColor: '#9fc6e7', pantsColor: '#4b6584', shoeColor: '#f29a3a', body: 'round', mouth: 'small' },
  { ...DEFAULT_CREATOR, name: 'Kofi', voice: 'male', face: 'round', skin: SKIN[6], eyes: 'round', hair: 'afro', hairColor: HAIR_COLORS[0], outfit: 'stripes', outfitColor: '#2f3542', blush: 'soft', blushColor: BLUSH_COLORS[2], body: 'average', mouth: 'wide', shoeColor: '#e86f5b' },
];

const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
export function randomCreator(): CreatorConfig {
  return {
    name: pick(['Sunny', 'Pip', 'Bao', 'Juno', 'Kiki', 'Remy', 'Tali', 'Ollie']),
    body: pick(BODY).id, face: pick(FACE).id, skin: pick(SKIN), eyes: pick(EYES).id, eyeColor: pick(EYE_COLORS), lashes: Math.random() < 0.4,
    brows: pick(BROWS).id, mouth: pick(MOUTHS).id, hair: pick(HAIR).id, hairColor: pick(HAIR_COLORS),
    blush: pick(BLUSH).id, blushColor: pick(BLUSH_COLORS), outfit: pick(OUTFIT).id, outfitColor: pick(OUTFIT_COLORS),
    pantsColor: pick(PANTS_COLORS), shoeColor: pick(SHOE_COLORS),
    glasses: Math.random() < 0.3 ? pick(GLASSES).id : 'none', hat: Math.random() < 0.25 ? pick(HATS).id : 'none', hatColor: pick(HAT_COLORS),
    facialHair: Math.random() < 0.3 ? pick(FACIAL_HAIR).id : 'none',
  };
}

/** Accept a config from storage or from the other side of a call; anything unknown falls back to defaults. */
export function sanitizeCreator(x: unknown): CreatorConfig | null {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const c = x as Record<string, unknown>, d = DEFAULT_CREATOR;
  const hex = (v: unknown, def: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : def);
  const one = <T extends string>(v: unknown, opts: Opt<T>[], def: T) => (opts.some(o => o.id === v) ? (v as T) : def);
  return {
    name: typeof c.name === 'string' ? c.name.slice(0, 24) : d.name,
    body: one(c.body, BODY, d.body), face: one(c.face, FACE, d.face), skin: hex(c.skin, d.skin),
    eyes: one(c.eyes, EYES, d.eyes), eyeColor: hex(c.eyeColor, d.eyeColor), lashes: !!c.lashes,
    brows: one(c.brows, BROWS, d.brows), mouth: one(c.mouth, MOUTHS, d.mouth),
    hair: one(c.hair, HAIR, d.hair), hairColor: hex(c.hairColor, d.hairColor),
    blush: one(c.blush, BLUSH, d.blush), blushColor: hex(c.blushColor, d.blushColor),
    outfit: one(c.outfit, OUTFIT, d.outfit), outfitColor: hex(c.outfitColor, d.outfitColor),
    pantsColor: hex(c.pantsColor, d.pantsColor), shoeColor: hex(c.shoeColor, d.shoeColor),
    glasses: one(c.glasses, GLASSES, d.glasses), hat: one(c.hat, HATS, d.hat), hatColor: hex(c.hatColor, d.hatColor),
    facialHair: one(c.facialHair, FACIAL_HAIR, d.facialHair),
    ...(c.species === 'horse' || c.species === 'duck' ? { species: c.species } : {}),
    ...(c.voice === 'male' || c.voice === 'female' ? { voice: c.voice } : {}),
  };
}
