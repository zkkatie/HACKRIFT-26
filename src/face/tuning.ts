// P1: knobs for face tracking that can be changed live from the debug panel (?debug or press d).
// Saved on-device, so each demo laptop keeps its own tuning. Once happy, copy the values from the
// debug panel ("Copy settings") into DEFAULT_TUNING so everyone gets them.
import { load, save } from '../storage';

export interface FaceTuning {
  /** Flip a head axis if it moves the wrong way (1 or -1). Set automatically by the direction check. */
  signYaw: number; signPitch: number; signRoll: number;
  /** Flip eyes-only left/right gaze (1 or -1). */
  signGazeX: number;
  /** Some cameras/models report left and right eye swapped. */
  swapEyes: boolean;
  /** How far, in radians, the combined head + eye direction can go before it counts as looking away. */
  awaySide: number;   // left/right
  awayUp: number;
  awayDown: number;   // usually smaller: looking down at a phone is the classic "not here"
  /** How much eye movement adds to head direction (radians at full eye deflection). */
  eyeWeightX: number;
  eyeWeightY: number;
  /** Treat both eyes closed (longer than a blink) as not looking. */
  eyesClosedIsAway: boolean;
  /** Recognise hand gestures (thumbs up, wave...). Costs a bit of CPU. */
  gestures: boolean;
}

export const DEFAULT_TUNING: FaceTuning = {
  // On a real laptop webcam, raw yaw and roll both came out mirrored (turn/tilt right showed as left).
  signYaw: -1, signPitch: 1, signRoll: -1,
  signGazeX: 1,
  swapEyes: false,
  awaySide: 0.3,   // ~17 deg
  awayUp: 0.3,     // ~17 deg
  awayDown: 0.22,  // ~13 deg
  eyeWeightX: 0.6,
  eyeWeightY: 0.25, // vertical eye readings are noisy; head pitch does most of the work
  eyesClosedIsAway: true,
  gestures: true,
};

// Bump the version when defaults change, so old saved tuning doesn't override the fix.
const KEY = 'face-tuning-v3';

export function loadTuning(): FaceTuning {
  return { ...DEFAULT_TUNING, ...load<Partial<FaceTuning>>(KEY, {}) };
}

export function saveTuning(t: FaceTuning): void {
  save(KEY, t);
}
