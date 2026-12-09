// Character options for the Mii-style avatars, plus presets. No three.js here, so the editor UI
// stays light; the 3D build lives in avatar.ts.
import { load, save } from '../storage';
import { sanitizeCreator, type CreatorConfig } from '../creator/creatorConfig';

export type HairStyle = 'curly' | 'bun' | 'short' | 'long' | 'none';
export type FacialHair = 'none' | 'stubble' | 'goatee' | 'beard';
export type Glasses = 'none' | 'round' | 'square' | 'goggles';

export interface AvatarConfig {
  name: string;
  skin: string;
  hair: HairStyle;
  hairColor: string;
  facialHair: FacialHair;
  glasses: Glasses;
  shirt: string;
  stripes: boolean;
  eyes: string;
}

export const SKIN_TONES = ['#f6d7c3', '#eab996', '#d09a6c', '#b07850', '#8d5a3b', '#653d26'];
export const HAIR_COLORS = ['#1d1a18', '#3b2a20', '#6b4a2f', '#d8b25a', '#8e3b22', '#9a9a9a', '#e88fb4', '#5b7fd6'];
export const SHIRT_COLORS = ['#1f1f1f', '#e48a7a', '#ffffff', '#4f7cc9', '#3f9b7a', '#f2c94c', '#9b6fd6', '#c94f4f'];
export const EYE_COLORS = ['#2b2b2b', '#5a3a1e', '#3d6fa8', '#3f7d4f'];

export const HAIR_STYLES: { id: HairStyle; label: string }[] = [
  { id: 'curly', label: 'Curly' }, { id: 'bun', label: 'Bun' }, { id: 'short', label: 'Short' },
  { id: 'long', label: 'Long' }, { id: 'none', label: 'Bald' },
];
export const FACIAL_HAIR: { id: FacialHair; label: string }[] = [
  { id: 'none', label: 'None' }, { id: 'stubble', label: 'Stubble' }, { id: 'goatee', label: 'Goatee' }, { id: 'beard', label: 'Beard' },
];
export const GLASSES: { id: Glasses; label: string }[] = [
  { id: 'none', label: 'None' }, { id: 'round', label: 'Round' }, { id: 'square', label: 'Square' }, { id: 'goggles', label: 'Safety' },
];

export const PRESETS: AvatarConfig[] = [
  {
    name: 'Asri', skin: '#b07850', hair: 'bun', hairColor: '#1d1a18', facialHair: 'beard',
    glasses: 'goggles', shirt: '#1f1f1f', stripes: true, eyes: '#3b2a20',
  },
  {
    name: 'Shri', skin: '#8d5a3b', hair: 'curly', hairColor: '#1d1a18', facialHair: 'stubble',
    glasses: 'none', shirt: '#e48a7a', stripes: false, eyes: '#2b2b2b',
  },
  {
    name: 'Sunny', skin: '#eab996', hair: 'long', hairColor: '#8e3b22', facialHair: 'none',
    glasses: 'round', shirt: '#4f7cc9', stripes: false, eyes: '#3d6fa8',
  },
];

const KEY = 'avatar';
export const loadAvatar = (): AvatarConfig => ({ ...PRESETS[0], ...load<Partial<AvatarConfig>>(KEY, {}) });
export const saveAvatar = (a: AvatarConfig) => save(KEY, a);

/** What a pet looks like. Sent over calls so the other side sees your character. */
export type PetLook = { kind: 'duck' } | { kind: 'avatar'; avatar: AvatarConfig }
  // Layered hand-drawn character (src/drawn). Images stay on-device, so the other side of a call sees the built-in drawing.
  // A studio avatar travels as its settings (creator), so the other side can draw it too.
  | { kind: 'drawn'; creator?: CreatorConfig };

/** Accept only well-formed configs from the other side of a call. */
export function sanitizeLook(x: unknown): PetLook | null {
  const l = x as PetLook;
  if (l?.kind === 'duck') return { kind: 'duck' };
  if (l?.kind === 'drawn') { const creator = sanitizeCreator(l.creator); return creator ? { kind: 'drawn', creator } : { kind: 'drawn' }; }
  if (l?.kind !== 'avatar' || !l.avatar || typeof l.avatar !== 'object' || Array.isArray(l.avatar)) return null;
  const a = l.avatar, hex = (v: unknown, d: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d);
  const pick = <T extends string>(v: unknown, opts: { id: T }[], d: T) => (opts.some(o => o.id === v) ? (v as T) : d);
  const base = PRESETS[0];
  return {
    kind: 'avatar',
    avatar: {
      name: typeof a.name === 'string' ? a.name.slice(0, 24) : 'Friend',
      skin: hex(a.skin, base.skin), hairColor: hex(a.hairColor, base.hairColor), shirt: hex(a.shirt, base.shirt), eyes: hex(a.eyes, base.eyes),
      hair: pick(a.hair, HAIR_STYLES, base.hair), facialHair: pick(a.facialHair, FACIAL_HAIR, base.facialHair),
      glasses: pick(a.glasses, GLASSES, base.glasses), stripes: !!a.stripes,
    },
  };
}
