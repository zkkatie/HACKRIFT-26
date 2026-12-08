// A short, soft "ding-ding" when you start smiling. Made with the Web Audio API (no sound files).
// Only plays on your own device, never sent over a call. Can be muted.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { ExpressionSource } from '../face/expressionStore';
import { load, save } from '../storage';
import { exaggerate, SmileTrigger } from './exaggerate';

const KEY = 'smile-sound';
const EVENT = 'mirrorpet:smile-sound';
const get = () => load<boolean>(KEY, true);
const sub = (cb: () => void) => { window.addEventListener(EVENT, cb); return () => window.removeEventListener(EVENT, cb); };

let ctx: AudioContext | null = null;
export function playChime() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t0 = ctx.currentTime;
    // Two rising notes (E6 then A6), bell-ish: sine + a quiet octave, fast attack, gentle fade.
    [[1318.5, 0], [1760, 0.09]].forEach(([hz, at]) => {
      for (const [mult, vol] of [[1, 0.12], [2, 0.03]] as const) {
        const o = ctx!.createOscillator(), g = ctx!.createGain();
        o.type = 'sine';
        o.frequency.value = hz * mult;
        g.gain.setValueAtTime(0, t0 + at);
        g.gain.linearRampToValueAtTime(vol, t0 + at + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + 0.35);
        o.connect(g).connect(ctx!.destination);
        o.start(t0 + at); o.stop(t0 + at + 0.4);
      }
    });
  } catch { /* no audio, no problem */ }
}

export function useSmileSound(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(sub, get, get);
  return [on, v => { save(KEY, v); window.dispatchEvent(new Event(EVENT)); }];
}

/** Plays the chime at the start of each smile (live camera only). */
export function useSmileChime(source: ExpressionSource) {
  const [on] = useSmileSound();
  const trig = useRef(new SmileTrigger());
  useEffect(() => source.subscribe(frame => {
    if (!frame.faceFound || frame.lookingAway) return;
    if (trig.current.update(exaggerate(frame).smile, performance.now()) && on) playChime();
  }), [source, on]);
}

export function SmileSoundToggle() {
  const [on, set] = useSmileSound();
  return <button onClick={() => set(!on)} title="Sound when you smile" aria-label="Smile sound">{on ? '🔔' : '🔕'}</button>;
}
