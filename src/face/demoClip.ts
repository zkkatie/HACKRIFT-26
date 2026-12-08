import { NEUTRAL_FRAME, type ExpressionFrame } from '../contracts';
import { validateClip } from './clips';

const DEMO_SECONDS = 13;
const FPS = 30;

function demoFrame(i: number): ExpressionFrame {
  const s = i / FPS;
  const frame = { ...NEUTRAL_FRAME, t: Math.round(s * 1000), faceFound: true };
  if (s >= 0.75 && s < 2.6) return { ...frame, smile: 0.85 };
  if (s >= 2.8 && s < 3.15) return { ...frame, blinkL: 1 };
  if (s >= 3.4 && s < 3.75) return { ...frame, blinkR: 1 };
  if (s >= 4 && s < 7) {
    const open = 0.45 + 0.35 * Math.sin(s * 18);
    if (s < 5) return { ...frame, mouthOpen: open };
    if (s < 6) return { ...frame, mouthOpen: open * 0.65, mouthWide: 0.85 };
    return { ...frame, mouthOpen: open * 0.5, mouthPucker: 0.85 };
  }
  if (s >= 7 && s < 8.5) return { ...frame, arms: { r: [2.2, 2.6 + 0.4 * Math.sin(s * 11)] }, gesture: 'Open_Palm', gestureSide: 'r', waving: true };
  if (s >= 8.5 && s < 9.5) return { ...frame, gesture: 'Thumb_Up', gestureSide: 'l' };
  if (s >= 9.5 && s < 10.5) return { ...frame, gesture: 'Victory', gestureSide: 'r' };
  if (s >= 10.5 && s < 12.5) return { ...frame, gazeX: 0.7, headYaw: 0.4, lookingAway: true };
  return frame;
}

// Bundled sample expression data. No camera, audio recording, or asset request is needed.
export const demoClip = validateClip({
  id: 'mirrorpet-offline-demo',
  name: 'Offline demo',
  frames: Array.from({ length: DEMO_SECONDS * FPS + 1 }, (_, i) => demoFrame(i)),
});
