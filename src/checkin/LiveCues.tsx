// Shown during the check-in: what the camera is noticing right now, in plain words.
// Same signals the check-in saves (smile, looking away, face movement, head down, blinks), so people can SEE
// that their own face, against their own usual, is what Mirrorpet learns from. Nothing is recorded or sent.
import { useEffect, useRef, useState } from 'react';
import type { ExpressionFrame } from '../contracts';
import { BlinkTracker } from '../face/blinks';

const HEAD_DOWN = -0.2;
const GOAL_S = 20; // seconds of visible face that make a good reading

interface Live { practice: boolean; seen: boolean; seenS: number; smile: number; lookingPct: number; movement: number; head: 'up' | 'level' | 'down'; blinks: number; frames: number }
const EMPTY: Live = { practice: false, seen: false, seenS: 0, smile: 0, lookingPct: 0, movement: 0, head: 'level', blinks: 0, frames: 0 };

export function LiveCues({ subscribe, cameraOn, onCamera, petName }: {
  subscribe: (l: (f: ExpressionFrame) => void) => () => void; cameraOn: boolean; onCamera: () => void; petName: string;
}) {
  const acc = useRef({ ...EMPTY, lastSynthetic: 0, lastSeen: 0, lastT: 0, looking: 0, smileE: 0, moveE: 0, pitch: 0, prev: null as ExpressionFrame | null, blink: new BlinkTracker() });
  const [live, setLive] = useState<Live>(EMPTY);

  useEffect(() => subscribe(f => {
    const a = acc.current;
    if (!f.t) return;
    if (f.synthetic) a.lastSynthetic = performance.now();
    if (a.blink.update(f)) a.blinks++;
    if (!f.faceFound) { a.prev = null; return; }
    if (a.lastT && f.t - a.lastT <= 200) a.seenS += (f.t - a.lastT) / 1000;
    a.lastT = f.t; a.lastSeen = performance.now(); a.frames++;
    if (!f.lookingAway) a.looking++;
    a.smileE += (f.smile - a.smileE) * 0.15;
    a.pitch += (f.headPitch - a.pitch) * 0.15;
    if (a.prev) {
      const d = Math.abs(f.smile - a.prev.smile) + Math.abs(f.mouthOpen - a.prev.mouthOpen) + Math.abs(f.browUp - a.prev.browUp) + Math.abs(f.browDown - a.prev.browDown);
      a.moveE += (Math.min(1, d * 6) - a.moveE) * 0.08;
    }
    a.prev = f;
  }), [subscribe]);

  useEffect(() => {
    const id = setInterval(() => {
      const a = acc.current;
      setLive({
        practice: performance.now() - a.lastSynthetic < 1500,
        seen: performance.now() - a.lastSeen < 1200, seenS: a.seenS, smile: a.smileE,
        lookingPct: a.frames ? a.looking / a.frames : 0, movement: a.moveE,
        head: a.pitch < HEAD_DOWN ? 'down' : a.pitch > 0.2 ? 'up' : 'level', blinks: a.blinks, frames: a.frames,
      });
    }, 250);
    return () => clearInterval(id);
  }, []);

  const pct = Math.min(1, live.seenS / GOAL_S);
  const R = 26, C = 2 * Math.PI * R;
  const word = (v: number) => (v > 0.6 ? 'a lot' : v > 0.3 ? 'some' : v > 0.1 ? 'a little' : 'not much');

  return (
    <section className="lc" aria-label={`What ${petName} notices`}>
      <div className="lc-head">
        <svg className="lc-ring" viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r={R} className="lc-track" />
          <circle cx="32" cy="32" r={R} className="lc-fill" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} transform="rotate(-90 32 32)" />
        </svg>
        <div>
          <strong>{!cameraOn ? 'Camera is off' : !live.seen ? `${petName} can’t see you` : pct >= 1 ? 'Got a good reading' : `${petName} is getting to know today’s you`}</strong>
          <span>{!cameraOn
            ? 'Taps still count. With the camera on, your expressions are compared with your usual too.'
            : !live.seen ? 'Face the screen in good light.'
            : `${Math.round(live.seenS)} of ${GOAL_S} seconds. Just be yourself, talk or tap.`}</span>
        </div>
        {!cameraOn && <button className="ui-btn primary" onClick={onCamera}>Turn on camera</button>}
      </div>
      {cameraOn && live.frames > 0 && (
        <ul className="lc-list">
          <li><span>Smiling</span><i className="lc-bar"><b style={{ width: `${Math.round(live.smile * 100)}%` }} /></i><em>{word(live.smile)}</em></li>
          <li><span>Looking at the screen</span><i className="lc-bar"><b style={{ width: `${Math.round(live.lookingPct * 100)}%` }} /></i><em>{Math.round(live.lookingPct * 100)}%</em></li>
          <li><span>Face movement</span><i className="lc-bar"><b style={{ width: `${Math.round(live.movement * 100)}%` }} /></i><em>{word(live.movement)}</em></li>
          <li><span>Head</span><i className="lc-pill">{live.head === 'down' ? 'tipped down' : live.head === 'up' ? 'tipped up' : 'level'}</i><em /></li>
          <li><span>Blinks</span><i className="lc-pill">{live.blinks}</i><em /></li>
        </ul>
      )}
      {live.practice && <p className="lc-practice">Practice face: shown here so you can see how it works, but only your taps are saved.</p>}
      <p className="lc-foot">Worked out on this device, as numbers. No video is saved or sent. Only compared with your own usual, never with anyone else.</p>
    </section>
  );
}
