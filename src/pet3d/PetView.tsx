// Picks the 2D pet (P2's Pet.tsx), the 3D duck, or your custom character. Same props either way.
// The choice is saved on-device and shared across every screen (home, check-in, call).
import { Component, lazy, Suspense, useSyncExternalStore, type ReactNode } from 'react';
import type { ExpressionFrame, Gesture } from '../contracts';
import { useExpressionFrame, type ExpressionSource } from '../face/expressionStore';
import { Pet } from '../pet/Pet';
import { load, save } from '../storage';
import { exaggerate } from './exaggerate';
import { loadAvatar, saveAvatar, type AvatarConfig, type PetLook } from './avatarConfig';

const Pet3D = lazy(() => import('./Pet3D')); // three.js only downloads if 3D is used

class Pet3DBoundary extends Component<{ fallback: ReactNode; children: ReactNode }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <>{this.props.fallback}<small className="muted">3D unavailable. Showing the 2D pet.</small></>;
  }
}

export type PetStyle = '2d' | 'duck' | 'me';
const KEY = 'pet-style';
const EVENT = 'mirrorpet:pet-style';

function getStyle(): PetStyle {
  const s = load<string>(KEY, 'duck');
  return s === '2d' || s === 'me' ? s : 'duck'; // older saves used '3d' for the duck
}
function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}
const notify = () => window.dispatchEvent(new Event(EVENT));

export function usePetStyle(): [PetStyle, (s: PetStyle) => void] {
  const style = useSyncExternalStore(subscribe, getStyle, getStyle);
  return [style, (s: PetStyle) => { save(KEY, s); notify(); }];
}

// Cache so useSyncExternalStore gets a stable object between changes.
let avatarCache: AvatarConfig | null = null;
const getAvatar = () => (avatarCache ??= loadAvatar());

export function clearAvatarCache() {
  avatarCache = null;
}

export function useAvatar(): [AvatarConfig, (a: AvatarConfig) => void] {
  const avatar = useSyncExternalStore(subscribe, getAvatar, getAvatar);
  return [avatar, (a: AvatarConfig) => { saveAvatar(a); avatarCache = a; notify(); }];
}

/** What this device's pet looks like right now (sent to the other side of a call). null = 2D pet. */
export function useMyLook(): PetLook | null {
  const [style] = usePetStyle();
  const [avatar] = useAvatar();
  if (style === 'me') return { kind: 'avatar', avatar };
  if (style === 'duck') return { kind: 'duck' };
  return null;
}

/** How long a lost face is treated as a glitch, and how long until the pet nods off. */
export const HOLD_MS = 1500;
export const DOZE_MS = 8000;

const GESTURE_EMOJI: Record<Gesture, string> = {
  Thumb_Up: '👍', Thumb_Down: '👎', Open_Palm: '👋', Closed_Fist: '✊', Victory: '✌️', Pointing_Up: '☝️', ILoveYou: '💖',
};

interface Props {
  frame: ExpressionFrame;
  lastTracked?: ExpressionFrame;
  size?: number;
  color?: string;
  showPresence?: boolean;
  /** Force a look (e.g. the other person's character on a call). Omit to use this device's choice. */
  look?: PetLook | null;
}

export function PetView({ look, frame, lastTracked, ...rest }: Props) {
  const myLook = useMyLook();
  // Face lost: for a moment it's probably a glitch (hand over face, bad light), so hold the last pose.
  // After that the pet reacts honestly: sleepy while you're gone, and it nods off after a while.
  const goneMs = frame.t && !frame.faceFound && lastTracked ? frame.t - lastTracked.t : 0;
  const heldPose = goneMs > 0 && goneMs < HOLD_MS ? lastTracked : undefined;
  const dozing = (rest.showPresence ?? true) && goneMs >= DOZE_MS;
  const display = heldPose ?? frame;
  const props = { ...rest, frame: exaggerate(display) };
  const shown = look === undefined ? myLook : look;
  const g = props.frame.gesture;
  const pet = shown === null
    ? <Pet {...props} />
    : <Pet3DBoundary fallback={<Pet {...props} />}>
        <Suspense fallback={<Pet {...props} />}><Pet3D {...props} look={shown} paused={!!heldPose} dozing={dozing} /></Suspense>
      </Pet3DBoundary>;
  return (
    <div className="pet-wrap">
      {pet}
      {/* key restarts the pop animation each time the gesture changes */}
      {dozing && <span className="zzz" role="status" aria-label="Your pet dozed off. It can't see you."><i>z</i><i>z</i><i>Z</i></span>}
      {!heldPose && g && <span key={frame.waving ? 'wave' : g} className="gesture-bubble" aria-label={frame.waving ? 'Wave' : g}>
        {g === 'Open_Palm' && frame.waving === false ? '✋' : GESTURE_EMOJI[g]}
      </span>}
    </div>
  );
}

export function TrackedPet({ source, ...props }: Omit<Props, 'frame' | 'lastTracked'> & { source: ExpressionSource }) {
  const frame = useExpressionFrame(source);
  return <PetView {...props} frame={frame} lastTracked={source.getLastTracked()} />;
}

export function PetStyleToggle() {
  const [style, setStyle] = usePetStyle();
  return (
    <select value={style} onChange={e => setStyle(e.target.value as PetStyle)} aria-label="Pet style">
      <option value="duck">Pet: Duck</option>
      <option value="me">Pet: My character</option>
      <option value="2d">Pet: 2D</option>
    </select>
  );
}
