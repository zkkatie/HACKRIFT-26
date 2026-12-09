/**
 * SHARED CONTRACTS — agree on these in hour 1, then change only with the whole team.
 *
 *  P1 (face)     produces ExpressionFrame        -> consumed by P2 (pet) and P4 (call)
 *  P3 (checkin)  produces TrendResult            -> consumed by P2 (UI)
 *  P5 (safety)   produces SafetyResult           -> sits in front of anything that touches an LLM
 */

/** One frame of facial expression. All values normalised. Raw video NEVER leaves the device. */
export interface ExpressionFrame {
  t: number;            // ms timestamp
  faceFound: boolean;
  smile: number;        // 0..1
  mouthOpen: number;    // 0..1
  blinkL: number;       // 0..1 (1 = closed)
  blinkR: number;       // 0..1
  browUp: number;       // 0..1
  browDown: number;     // 0..1 (frown)
  gazeX: number;        // -1 (left) .. 1 (right)
  gazeY: number;        // -1 (down) .. 1 (up)
  headYaw: number;      // radians, + = turned right
  headPitch: number;    // radians, + = looking up
  headRoll: number;     // radians, + = tilted right
  lookingAway: boolean; // head or eyes clearly off-screen
  gesture?: Gesture;    // optional hand gesture (P1 add-on); absent = none. Sent over calls like the rest.
  gestureSide?: 'l' | 'r'; // mirrored side of the recognised hand
  waving?: boolean;     // open palm with side-to-side motion
  mouthPucker?: number; // 0..1 lips pushed forward / rounded ("oo", "o"). Optional P1 add-on.
  mouthWide?: number;   // 0..1 lips stretched sideways ("ee"). Optional P1 add-on.
  arms?: ArmPose;       // where your arms are, if the camera can see them. Optional P1 add-on.
  handToFace?: boolean; // a hand is touching or very near the face (from arm tracking). Optional P1 add-on.
  synthetic?: boolean;  // made up (practice face) or replayed (demo/recorded clip), not a live face. Never saved as yours.
}

/**
 * Arm angles, mirrored like the pet (r = the arm on the right of the screen = your right arm).
 * Each side is [upper, lower] in radians, measured on screen: 0 = pointing straight down,
 * + = swung towards screen right, PI = straight up. lower is the forearm's own direction (not relative).
 * A side is missing when that arm isn't visible.
 */
export interface ArmPose { l?: [number, number]; r?: [number, number] }

/** MediaPipe Gesture Recognizer's built-in gestures (minus "None"). */
export type Gesture = 'Thumb_Up' | 'Thumb_Down' | 'Open_Palm' | 'Closed_Fist' | 'Victory' | 'Pointing_Up' | 'ILoveYou';

export const NEUTRAL_FRAME: ExpressionFrame = {
  t: 0, faceFound: false, smile: 0, mouthOpen: 0, blinkL: 0, blinkR: 0,
  browUp: 0, browDown: 0, gazeX: 0, gazeY: 0, headYaw: 0, headPitch: 0, headRoll: 0,
  lookingAway: false,
};

/** One daily ~30s check-in. */
export interface CheckInEntry {
  date: string;          // YYYY-MM-DD
  mood: number;          // 1..5 (tap)
  energy: number;        // 1..5 (tap)
  note?: string;         // optional free text (always passes the crisis filter first)
  smileAvg: number;      // 0..1, mean smile during the check-in
  lookAwayRatio: number; // 0..1, share of frames looking away
  // Optional face signals (P1 add-on). Older entries won't have them, so always treat as maybe-missing.
  blinkRate?: number;      // blinks per minute while the face was visible
  expressiveness?: number; // 0..1, how much the face moved (smile, mouth, brows)
  headDownRatio?: number;  // 0..1, share of face frames with the head tipped down
}

export type TrendStatus = 'not-enough-data' | 'steady' | 'lower' | 'much-lower';

/** Comparison against the user's OWN baseline. Never a diagnosis. */
export interface TrendResult {
  status: TrendStatus;
  z: number;              // recent composite vs baseline, in baseline SDs
  reasons: string[];      // human-readable "why", shown to the user
  daysOfData: number;
  /** P3 add-on: the personal pattern model's view (which recent days are unusual for you, and why). */
  pattern?: import('./checkin/patternModel').PatternSummary;
}

export type SafetyLevel = 'ok' | 'concern' | 'crisis';

export interface SafetyResult {
  level: SafetyLevel;
  matched: string[];      // which rules fired (for debugging/judges, not shown verbatim)
}

/** Messages sent over a call. Only expressions + control; never video. */
export type CallMessage =
  | { type: 'frame'; frame: ExpressionFrame }
  | { type: 'hello'; role: 'pet' | 'listener'; name: string }
  | { type: 'bye' }
  // P1 add-on: what my pet looks like (duck or custom character). Receivers must validate it.
  | { type: 'look'; look: unknown }
  // P5 add-on: "share my week" (null = stopped sharing). Only sent while the user chooses to share.
  | { type: 'week'; week: import('./share/weekSummary').WeekSummary | null };
