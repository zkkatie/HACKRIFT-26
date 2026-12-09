// The home pet, with a life of its own when it can't see you: it breathes, blinks, looks around, and every
// few seconds does something small (waves, hops, spins, giggles, gives a thumbs-up). Tap it to make it react.
// As soon as your face is tracked, it copies you instead. "Reduce motion" keeps it calm: blinks only.
import { useEffect, useRef, useState } from 'react';
import { NEUTRAL_FRAME, type ExpressionFrame, type Gesture } from '../contracts';
import { createExpressionStore, type ExpressionSource } from '../face/expressionStore';
import { TrackedPet } from '../pet3d/PetView';

type Action = 'wave' | 'hop' | 'spin' | 'giggle' | 'look' | 'thumbs' | 'heart';
const ACTIONS: Action[] = ['wave', 'hop', 'spin', 'giggle', 'look', 'thumbs', 'wave', 'heart'];
const LENGTH: Record<Action, number> = { wave: 2200, hop: 1100, spin: 1300, giggle: 1600, look: 2400, thumbs: 1800, heart: 1800 };
const FACE_GRACE_MS = 1500;

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * `talking` (help chat): the pet always plays itself rather than copying your face, and moves its mouth
 * while it reads a reply aloud.
 */
export function IdlePet({ source, size, talking }: { source: ExpressionSource; size: number; talking?: boolean }) {
  const puppet = talking !== undefined, talkRef = useRef(false);
  talkRef.current = !!talking;
  const [idleStore] = useState(createExpressionStore);
  const [idle, setIdle] = useState(true);
  const [act, setAct] = useState<{ a: Action; key: number } | null>(null);
  const lastFace = useRef(-Infinity);
  const action = useRef<{ a: Action; at: number } | null>(null);

  // Idle = no tracked face for a moment.
  useEffect(() => source.subscribe(f => { if (f.t && f.faceFound) lastFace.current = performance.now(); }), [source]);
  useEffect(() => {
    const id = setInterval(() => setIdle(puppet || performance.now() - lastFace.current > FACE_GRACE_MS), 400);
    return () => clearInterval(id);
  }, []);

  const play = (a: Action) => {
    if (reduced()) return;
    action.current = { a, at: performance.now() };
    setAct({ a, key: Date.now() });
    setTimeout(() => { if (action.current?.a === a) { action.current = null; setAct(null); } }, LENGTH[a]);
  };

  // A small action every 5–8 s while idle.
  useEffect(() => {
    if (!idle) { action.current = null; setAct(null); return; }
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      timer = setTimeout(() => {
        if (!document.hidden) play(ACTIONS[Math.floor(Math.random() * ACTIONS.length)]);
        next();
      }, 5000 + Math.random() * 3000);
    };
    timer = setTimeout(() => { play('wave'); next(); }, 900); // say hello first
    return () => clearTimeout(timer);
  }, [idle]); // eslint-disable-line react-hooks/exhaustive-deps

  // The idle "face": breathing smile, blinks, a wandering gaze, plus the current action.
  useEffect(() => {
    if (!idle) return;
    let raf = 0, nextBlink = performance.now() + 1500;
    const tick = (now: number) => {
      const t = now / 1000;
      let blink = 0;
      if (now > nextBlink) { const p = (now - nextBlink) / 160; blink = p < 1 ? Math.sin(p * Math.PI) : 0; if (p >= 1) nextBlink = now + 2500 + Math.random() * 3000; }
      const f: ExpressionFrame = {
        ...NEUTRAL_FRAME, t: Date.now(), faceFound: true,
        smile: 0.35 + Math.sin(t * 0.7) * 0.08, blinkL: blink, blinkR: blink,
        gazeX: Math.sin(t * 0.37) * 0.35, gazeY: Math.sin(t * 0.23) * 0.15,
        headYaw: Math.sin(t * 0.3) * 0.06, headRoll: Math.sin(t * 0.5) * 0.03,
      };
      if (talkRef.current) {
        // Chatting: the mouth opens and closes in syllable-ish beats, with small nods.
        f.mouthOpen = 0.12 + 0.4 * Math.abs(Math.sin(t * 9) * Math.sin(t * 3.1)); f.smile = 0.55;
        f.headPitch = Math.sin(t * 2.2) * 0.05; f.gazeX *= 0.3; f.gazeY = 0;
      }
      const cur = talkRef.current ? null : action.current;
      if (cur) {
        const k = Math.min(1, (now - cur.at) / LENGTH[cur.a]), env = Math.sin(k * Math.PI);
        if (cur.a === 'wave') { f.waving = true; f.gesture = 'Open_Palm' as Gesture; f.smile = 0.85; f.browUp = 0.3 * env; }
        if (cur.a === 'giggle') { f.smile = 1; f.mouthOpen = 0.45 * env; f.headRoll = Math.sin(t * 14) * 0.12 * env; f.blinkL = f.blinkR = 0.55 * env; }
        if (cur.a === 'look') { f.gazeX = Math.sin(k * Math.PI * 2) * 0.9; f.headYaw = Math.sin(k * Math.PI * 2) * 0.35; f.browUp = 0.5 * env; }
        if (cur.a === 'thumbs') { f.gesture = 'Thumb_Up'; f.smile = 0.9; }
        if (cur.a === 'heart') { f.gesture = 'ILoveYou'; f.smile = 0.95; f.blinkL = 0.9 * env; }
        if (cur.a === 'hop' || cur.a === 'spin') f.smile = 0.8;
      }
      idleStore.publish(f);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [idle, idleStore]);

  return (
    <button type="button" className={`idle-pet ${act ? `act-${act.a}` : ''}`}
      onClick={() => play((['giggle', 'hop', 'spin', 'heart'] as Action[])[Math.floor(Math.random() * 4)])}
      aria-label="Your pet. Tap to say hi">
      <TrackedPet source={idle || puppet ? idleStore : source} size={size} />
    </button>
  );
}
