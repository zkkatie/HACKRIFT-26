// Picks the 2D pet (P2's Pet.tsx) or the 3D duck. Same props either way.
// The choice is saved on-device and shared across every screen (home, check-in, call).
import { lazy, Suspense, useSyncExternalStore } from 'react';
import type { ExpressionFrame, Gesture } from '../contracts';
import { Pet } from '../pet/Pet';
import { load, save } from '../storage';

const Pet3D = lazy(() => import('./Pet3D')); // three.js only downloads if 3D is used

export type PetStyle = '2d' | '3d';
const KEY = 'pet-style';
const EVENT = 'mirrorpet:pet-style';

function getStyle(): PetStyle { return load<PetStyle>(KEY, '3d'); }
function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

export function usePetStyle(): [PetStyle, (s: PetStyle) => void] {
  const style = useSyncExternalStore(subscribe, getStyle, getStyle);
  const set = (s: PetStyle) => { save(KEY, s); window.dispatchEvent(new Event(EVENT)); };
  return [style, set];
}

interface Props { frame: ExpressionFrame; size?: number; color?: string; showPresence?: boolean }

const GESTURE_EMOJI: Record<Gesture, string> = {
  Thumb_Up: '👍', Thumb_Down: '👎', Open_Palm: '👋', Closed_Fist: '✊', Victory: '✌️', Pointing_Up: '☝️', ILoveYou: '💖',
};

export function PetView(props: Props) {
  const [style] = usePetStyle();
  const g = props.frame.gesture;
  const pet = style === '2d'
    ? <Pet {...props} />
    : <Suspense fallback={<Pet {...props} />}><Pet3D {...props} /></Suspense>;
  return (
    <div className="pet-wrap">
      {pet}
      {/* key restarts the pop animation each time the gesture changes */}
      {g && <span key={g} className="gesture-bubble" aria-label={g}>{GESTURE_EMOJI[g]}</span>}
    </div>
  );
}

export function PetStyleToggle() {
  const [style, setStyle] = usePetStyle();
  return <button onClick={() => setStyle(style === '3d' ? '2d' : '3d')}>Pet: {style.toUpperCase()}</button>;
}
