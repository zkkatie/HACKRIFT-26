// Shows a drawn character flat (2D rig) or inflated (3D). The choice is saved on this device.
import { lazy, Suspense, useSyncExternalStore } from 'react';
import type { ExpressionFrame } from '../contracts';
import { load, save } from '../storage';
import { DrawnPet } from './DrawnPet';
import type { DrawnRig } from './types';
import type { ExpressionOverride } from './rigMath';

const Drawn3D = lazy(() => import('../drawn3d/Drawn3D')); // three.js only loads when 3D is on

const KEY = 'drawn-3d', EVENT = 'mirrorpet:drawn-3d';
const get = () => load<boolean>(KEY, false);
const sub = (cb: () => void) => { window.addEventListener(EVENT, cb); return () => window.removeEventListener(EVENT, cb); };

export function useDrawn3D(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(sub, get, get);
  return [on, (v: boolean) => { save(KEY, v); window.dispatchEvent(new Event(EVENT)); }];
}

interface Props { rig: DrawnRig; frame: ExpressionFrame; size?: number; showPresence?: boolean; force3D?: boolean; override?: ExpressionOverride; crop?: { x: number; y: number; w: number; h: number } }

export function DrawnView({ force3D, crop, ...props }: Props) {
  const [pref] = useDrawn3D();
  const flat = <DrawnPet {...props} crop={crop} />;
  if (!(force3D ?? pref)) return flat;
  return <Suspense fallback={flat}><Drawn3D {...props} /></Suspense>;
}
