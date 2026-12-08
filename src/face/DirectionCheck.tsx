// P1: guided "which way is which" check. Different webcams and drivers report head turn, tilt and
// eyes in different directions, so instead of guessing we ask the user to move and measure it.
// Takes ~20 seconds; results are saved on this laptop.
import { useEffect, useRef, useState } from 'react';
import type { ExpressionFrame } from '../contracts';
import type { ExpressionStream } from './useExpressionStream';
import { useExpressionFrame } from './expressionStore';
import type { FaceTuning } from './tuning';

interface Step {
  id: string;
  prompt: string;
  /** Signed reading that should be clearly positive if the direction is right. */
  read: (f: ExpressionFrame) => number;
  minAbs: number;
  /** What to change if the reading came out negative. */
  fix: (t: FaceTuning) => Partial<FaceTuning>;
}

const STEPS: Step[] = [
  { id: 'turn', prompt: 'Turn your head to YOUR right and hold', read: f => f.headYaw, minAbs: 0.12, fix: t => ({ signYaw: -t.signYaw }) },
  { id: 'nod', prompt: 'Tilt your chin UP (look at the ceiling) and hold', read: f => f.headPitch, minAbs: 0.08, fix: t => ({ signPitch: -t.signPitch }) },
  { id: 'tilt', prompt: 'Tilt your head toward your RIGHT shoulder and hold', read: f => f.headRoll, minAbs: 0.1, fix: t => ({ signRoll: -t.signRoll }) },
  { id: 'eyes', prompt: 'Keep your head still. Look to YOUR right with only your eyes', read: f => f.gazeX, minAbs: 0.1, fix: t => ({ signGazeX: -t.signGazeX }) },
  { id: 'wink', prompt: 'Close only your LEFT eye and hold', read: f => f.blinkL - f.blinkR, minAbs: 0.15, fix: t => ({ swapEyes: !t.swapEyes }) },
];

const PREP_MS = 2500, HOLD_MS = 1500;

function beep(freq: number) {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = freq; g.gain.value = 0.08;
    o.connect(g).connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.12);
    o.onended = () => ctx.close();
  } catch { /* no audio, fine */ }
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[s.length >> 1] : 0;
};

type Result = { id: string; ok: boolean; flipped: boolean; value: number };

export function DirectionCheck({ face, onClose }: { face: ExpressionStream; onClose: () => void }) {
  const [phase, setPhase] = useState<'intro' | 'calib' | 'prep' | 'hold' | 'done'>('intro');
  const [i, setI] = useState(0);
  const [countdown, setCountdown] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const patch = useRef<Partial<FaceTuning>>({});
  const samples = useRef<number[]>([]);
  const [noFace, setNoFace] = useState(false);
  const { faceFound } = useExpressionFrame(face.frames, phase !== 'intro' && phase !== 'done');
  const faceRef = useRef(face);
  faceRef.current = face;

  // Step 0: neutral calibration first, so every reading is measured from "looking at the screen".
  useEffect(() => {
    if (phase !== 'calib') return;
    if (!face.calibrating) {
      if (face.calibration) { setPhase('prep'); setI(0); }
      else faceRef.current.calibrate();
    }
  }, [phase, face.calibrating, face.calibration]);

  // If the camera can't see a face for a few seconds, say so instead of silently waiting.
  useEffect(() => {
    if (phase === 'intro' || phase === 'done') { setNoFace(false); return; }
    const id = setTimeout(() => setNoFace(!faceRef.current.frames.getSnapshot().faceFound), 3000);
    return () => clearTimeout(id);
  }, [phase, i, faceFound]);

  useEffect(() => {
    if (phase !== 'prep') return;
    const end = performance.now() + PREP_MS;
    const id = setInterval(() => {
      const left = Math.ceil((end - performance.now()) / 1000);
      setCountdown(Math.max(0, left));
      if (performance.now() >= end) { clearInterval(id); beep(880); setPhase('hold'); }
    }, 100);
    return () => clearInterval(id);
  }, [phase, i]);

  useEffect(() => {
    if (phase !== 'hold') return;
    const step = STEPS[i];
    samples.current = [];
    const unsub = faceRef.current.subscribe(f => { if (f.faceFound) samples.current.push(step.read(f)); });
    const id = setTimeout(() => {
      unsub();
      beep(520);
      const v = median(samples.current);
      const ok = Math.abs(v) >= step.minAbs;
      const flipped = ok && v < 0;
      if (flipped) Object.assign(patch.current, step.fix({ ...faceRef.current.tuning, ...patch.current }));
      setResults(r => [...r, { id: step.id, ok, flipped, value: v }]);
      if (i + 1 < STEPS.length) { setI(i + 1); setPhase('prep'); }
      else {
        // Apply all fixes at once. Changing a direction triggers a fresh neutral calibration.
        if (Object.keys(patch.current).length) faceRef.current.setTuning(patch.current);
        setPhase('done');
      }
    }, HOLD_MS);
    return () => { clearTimeout(id); unsub(); };
  }, [phase, i]);

  const step = STEPS[i];
  return (
    <div className="dc-backdrop">
      <div className="dc-card">
        {phase === 'intro' && <>
          <h2>Direction check</h2>
          <p>About 20 seconds. You'll be asked to turn, tilt, look and wink. Read each instruction,
            then do it when you hear the <b>high beep</b> and come back at the <b>low beep</b>.</p>
          <div className="row">
            <button className="primary" disabled={face.status !== 'live'} onClick={() => { setResults([]); patch.current = {}; face.calibrate(); setPhase('calib'); }}>
              {face.status === 'live' ? 'Start' : 'Start the camera first'}
            </button>
            <button onClick={onClose}>Cancel</button>
          </div>
        </>}

        {phase === 'calib' && <><h2>Look straight at the screen</h2><p className="muted">Hold still...</p></>}

        {(phase === 'prep' || phase === 'hold') && <>
          <p className="muted small">Step {i + 1} of {STEPS.length}</p>
          <h2>{step.prompt}</h2>
          <p className="dc-count">{phase === 'prep' ? countdown || 'Go' : 'Hold...'}</p>
        </>}

        {noFace && <p className="dc-warn">Can't see your face. Move closer, face a light, or take off a cap.</p>}

        {phase === 'done' && <>
          <h2>Done</h2>
          <ul className="dc-results">
            {results.map(r => (
              <li key={r.id}>
                <b>{r.id}</b>: {!r.ok ? 'not detected (kept as is, try again with more movement)' : r.flipped ? 'was backwards, fixed' : 'correct'}
              </li>
            ))}
          </ul>
          {face.calibrating && <p className="muted">Look at the screen, recalibrating...</p>}
          <div className="row">
            <button className="primary" onClick={onClose}>Close</button>
            <button onClick={() => setPhase('intro')}>Run again</button>
          </div>
        </>}
      </div>
    </div>
  );
}
