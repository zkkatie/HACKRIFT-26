// P1: live readout of the expression stream, for checking head-pose signs and tuning thresholds.
// Open the app with ?debug in the URL, or press "d" anywhere (outside a text box) to toggle.
import { useEffect, useRef, useState } from 'react';
import type { ExpressionStream } from './useExpressionStream';
import { LOOK_AWAY_GAZE, LOOK_AWAY_PITCH, LOOK_AWAY_YAW } from './blendshapes';

const deg = (r: number) => Math.round((r * 180) / Math.PI);

function Bar({ label, value, signed = false, limit }: { label: string; value: number; signed?: boolean; limit?: number }) {
  const pct = signed ? (value + 1) * 50 : value * 100;
  const over = limit !== undefined && Math.abs(value) > limit;
  return (
    <div className="fd-row">
      <span className="fd-label">{label}</span>
      <span className="fd-track">
        {signed && <span className="fd-mid" />}
        {limit !== undefined && <>
          <span className="fd-limit" style={{ left: `${(1 - limit) * 50}%` }} />
          <span className="fd-limit" style={{ left: `${(1 + limit) * 50}%` }} />
        </>}
        <span className={`fd-dot ${over ? 'over' : ''}`} style={{ left: `${Math.min(100, Math.max(0, pct))}%` }} />
      </span>
      <span className="fd-val">{value.toFixed(2)}</span>
    </div>
  );
}

export function FaceDebug({ face }: { face: ExpressionStream }) {
  const [open, setOpen] = useState(() => new URLSearchParams(location.search).has('debug'));
  const [fps, setFps] = useState(0);
  const count = useRef(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.key === 'd' && !e.metaKey && !e.ctrlKey) setOpen(o => !o);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    const unsub = face.subscribe(() => { count.current++; });
    const id = setInterval(() => { setFps(count.current); count.current = 0; }, 1000);
    return () => { unsub(); clearInterval(id); };
  }, [open, face.subscribe]);

  if (!open) return null;
  const f = face.frame;
  // Head angles shown on a -1..1 bar where 1 = ~57 deg.
  return (
    <aside className="face-debug">
      <div className="fd-head">
        <strong>Face debug</strong>
        <span className="muted small">{face.engine ?? face.status} | {fps} fps | {f.faceFound ? 'face' : 'no face'}</span>
        <button onClick={() => setOpen(false)}>x</button>
      </div>
      <Bar label="smile" value={f.smile} />
      <Bar label="mouth open" value={f.mouthOpen} />
      <Bar label="blink L" value={f.blinkL} />
      <Bar label="blink R" value={f.blinkR} />
      <Bar label="brow up" value={f.browUp} />
      <Bar label="frown" value={f.browDown} />
      <Bar label="gaze x" value={f.gazeX} signed limit={LOOK_AWAY_GAZE} />
      <Bar label="gaze y" value={f.gazeY} signed />
      <Bar label={`yaw ${deg(f.headYaw)}°`} value={f.headYaw} signed limit={LOOK_AWAY_YAW} />
      <Bar label={`pitch ${deg(f.headPitch)}°`} value={f.headPitch} signed limit={LOOK_AWAY_PITCH} />
      <Bar label={`roll ${deg(f.headRoll)}°`} value={f.headRoll} signed />
      <div className={`fd-away ${f.lookingAway ? 'on' : ''}`}>{f.lookingAway ? 'LOOKING AWAY' : 'looking at screen'}</div>
      <p className="muted small">
        Check: turn head to your right, yaw should go right (+). Look up, pitch +. Tilt right, roll +.
        If not, flip the sign in HEAD_SIGN (face/blendshapes.ts).
      </p>
      <div className="row">
        <button disabled={face.status !== 'live' || face.calibrating} onClick={() => face.calibrate()}>
          {face.calibrating ? 'Hold still...' : 'Recalibrate (look at screen normally)'}
        </button>
        <button onClick={face.resetCalibration} disabled={!face.calibration}>Clear calibration</button>
      </div>
    </aside>
  );
}
