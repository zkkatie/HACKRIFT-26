// A hand-drawn character made of separate layers (from a PSD / Procreate export).
// Coordinates are in the original canvas pixels, so layers line up exactly as drawn.

export type Part =
  | 'body' | 'lHand' | 'rHand'
  | 'lEyeWhite' | 'rEyeWhite' | 'lPupil' | 'rPupil' | 'lBrow' | 'rBrow'
  | 'smile' | 'frown' | 'mouth' | 'mouthOpen'
  | 'pants' | 'pantsDeco'
  // Optional extras. Missing expression layers (blush, angry, tears, brows, mouths) are generated (fillMissing.ts).
  | 'hairBack' | 'hairFront' | 'blush' | 'angry' | 'tears' | 'glasses' | 'hat';

export interface DrawnLayer {
  url: string;              // image (data URL, blob URL or SVG data URL)
  x: number; y: number;     // top-left in canvas pixels
  w: number; h: number;
}

export interface DrawnRig {
  name: string;
  width: number; height: number;      // original canvas size
  parts: Partial<Record<Part, DrawnLayer>>;
  /** Visible layers we don't animate, drawn in file order above the body. */
  extras: DrawnLayer[];
  /** Colour used for generated eyelids (sampled from the body). */
  skin: string;
  /** Colour for the lid line and open mouth. */
  ink: string;
  /** Resting blush strength 0..1 (it grows with smiling). */
  blushRest?: number;
  /** Layers that were generated because the drawing didn't have them. */
  generated?: Part[];
  /** Set when the avatar studio made this rig: its settings (tiny, so calls can send them instead of images). */
  creator?: unknown;
  /** Studio options put on an uploaded drawing (hair, glasses…), applied by creator/dress.ts. */
  dress?: unknown;
  /** Measured head outline of an uploaded drawing (creator/headShape.ts), so hair can follow its real shape. */
  head?: unknown;
  /** Id in the drawings library, so several uploads are kept and you can switch back to any of them. */
  id?: string;
}

/** Layer names the rig understands. Spaces, underscores, dashes and case are ignored. */
export const LAYER_NAMES: Record<Part, string[]> = {
  body: ['body', 'head', 'torso'],
  lHand: ['lhand', 'lefthand', 'larm', 'leftarm'],
  rHand: ['rhand', 'righthand', 'rarm', 'rightarm'],
  lEyeWhite: ['leyewhite', 'leye', 'lefteye', 'lefteyewhite'],
  rEyeWhite: ['reyewhite', 'reye', 'righteye', 'righteyewhite'],
  lPupil: ['lblackpupil', 'lpupil', 'leftpupil', 'liris'],
  rPupil: ['rblackpupil', 'rpupil', 'rightpupil', 'riris'],
  lBrow: ['leyebrow', 'lbrow', 'lefteyebrow', 'leftbrow'],
  rBrow: ['reyebrow', 'rbrow', 'righteyebrow', 'rightbrow'],
  smile: ['smile', 'mouthsmile', 'happy'],
  frown: ['frown', 'mouthfrown', 'sad'],
  mouth: ['mouth', 'neutral', 'mouthneutral'],
  mouthOpen: ['mouthopen', 'open', 'openmouth'],
  pants: ['pants', 'shorts', 'clothes', 'bottom'],
  pantsDeco: ['pantsdeco', 'pattern', 'deco', 'clothesdeco'],
  hairBack: ['hairback', 'backhair', 'hairbehind'],
  hairFront: ['hairfront', 'hair', 'fringe', 'bangs', 'fronthair'],
  blush: ['blush', 'cheeks', 'cheek', 'blushes'],
  angry: ['angry', 'anger', 'vein', 'angrymark'],
  tears: ['tears', 'tear', 'cry', 'crying'],
  glasses: ['glasses', 'specs', 'spectacles'],
  hat: ['hat', 'cap', 'beanie'],
};

export const normalizeName = (n: string) => n.toLowerCase().replace(/[\s_\-.]+/g, '');

export function partFor(name: string): Part | null {
  const n = normalizeName(name);
  for (const [part, names] of Object.entries(LAYER_NAMES) as [Part, string[]][]) if (names.includes(n)) return part;
  return null;
}
