// P1: live readout of the expression stream, for checking head-pose signs and tuning thresholds.
// Open the app with ?debug in the URL, or press "d" anywhere (outside a text box) to toggle.
import { TrackedCues } from './CuePanel';
import { useEffect, useRef, useState } from 'react';
import type { ExpressionStream } from './useExpressionStream';
import { useExpressionFrame } from './expressionStore';
import { gazeTrust, lookDirection, NO_CALIBRATION } from './blendshapes';
import { clipDuration, downloadClip, MAX_CLIP_BYTES, parseClip } from './clips';
import type { FaceTuning } from './tuning';
import { DirectionCheck } from './DirectionCheck';

const deg = (r: number) => Math.round((r * 180) / Math.PI);

/** A bar from 0..1, or -1..1 when signed. Optional red limit lines at lo/hi (same scale). */
function Bar({ label, value, signed = false, lo, hi }: { label: string; value: number; signed?: boolean; lo?: number; hi?: number }) {
  const pos = (v: number) => `${Math.min(100, Math.max(0, signed ? (v + 1) * 50 : v * 100))}%`;
  const over = (hi !== undefined && value > hi) || (lo !== undefined && value < lo);
  return (
    <div className="fd-row">
      <span className="fd-label">{label}</span>
      <span className="fd-track">
        {signed && <span className="fd-mid" />}
        {lo !== undefined && <span className="fd-limit" style={{ left: pos(lo) }} />}
        {hi !== undefined && <span className="fd-limit" style={{ left: pos(hi) }} />}
        <span className={`fd-dot ${over ? 'over' : ''}`} style={{ left: pos(value) }} />
      </span>
      <span className="fd-val">{value.toFixed(2)}</span>
    </div>
  );
}

function Slider({ label, k, min, max, face }: { label: string; k: keyof FaceTuning; min: number; max: number; face: ExpressionStream }) {
  const v = face.tuning[k] as number;
  return (
    <label className="fd-row">
      <span className="fd-label">{label}</span>
      <input type="range" min={min} max={max} step={0.01} value={v}
        onChange={e => face.setTuning({ [k]: Number(e.target.value) } as Partial<FaceTuning>)} />
      <span className="fd-val">{deg(v)}°</span>
    </label>
  );
}

function Flip({ label, k, face }: { label: string; k: 'signYaw' | 'signPitch' | 'signRoll'; face: ExpressionStream }) {
  return (
    <label className="fd-flip">
      <input type="checkbox" checked={face.tuning[k] === -1} onChange={e => face.setTuning({ [k]: e.target.checked ? -1 : 1 })} />
      flip {label}
    </label>
  );
}

/** Record / replay expression clips (numbers only). Demo backup + the "read the emotion" test. */
function Clips({ face }: { face: ExpressionStream }) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [name, setName] = useState('Happy');
  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_CLIP_BYTES) { setMsg('That clip is too large (3 MB max)'); return; }
    const clip = await file.text().then(parseClip).catch(() => null);
    if (clip) { face.addClip(clip); setMsg(`Loaded "${clip.name}"`); } else setMsg('That file is not a Mirrorpet clip');
  };
  return (
    <div className="fd-clips">
      <div className="row">
        <strong>Clips</strong>
        <input className="fd-name" value={name} onChange={e => setName(e.target.value)} placeholder="clip name" />
        {face.recording
          ? <button className="danger" onClick={() => face.stopRecording(name)}>Stop</button>
          : <button disabled={face.status === 'idle' || face.status === 'loading'} onClick={face.startRecording}>Record</button>}
        <button onClick={() => fileRef.current?.click()}>Load file</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={e => onFile(e.target.files?.[0])} />
      </div>
      {msg && <p className="muted small">{msg}</p>}
      {face.clips.length === 0 && <p className="muted small">No clips yet. Record one as a backup in case the camera fails during the demo.</p>}
      {face.clips.map(c => (
        <div key={c.id} className="fd-clip">
          <span title={c.name}>{c.name} ({(clipDuration(c) / 1000).toFixed(1)} s)</span>
          {face.playing === c.id
            ? <button onClick={face.stop}>Stop</button>
            : <button onClick={() => face.playClip(c)}>Play</button>}
          <button onClick={() => downloadClip(c)}>Save</button>
          <button onClick={() => face.deleteClip(c.id)}>x</button>
        </div>
      ))}
    </div>
  );
}

/** Mirrored preview of the camera (debug only, stays on this laptop). The pet should move like this mirror. */
function CameraPreview({ face }: { face: ExpressionStream }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const src = face.videoRef.current?.srcObject ?? null;
    if (ref.current && ref.current.srcObject !== src) { ref.current.srcObject = src; ref.current.play().catch(() => {}); }
  });
  if (face.status !== 'live') return <p className="muted small">Start the camera to see the preview.</p>;
  return <video ref={ref} className="fd-cam" muted playsInline />;
}

export function FaceDebug({ face }: { face: ExpressionStream }) {
  const [open, setOpen] = useState(() => new URLSearchParams(location.search).has('debug'));
  const [showTuning, setShowTuning] = useState(false);
  const [fps, setFps] = useState(0);
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);
  const [showCam, setShowCam] = useState(false);
  const count = useRef(0);
  const f = useExpressionFrame(face.frames, open);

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

  if (!open) return checking ? <DirectionCheck face={face} onClose={() => setChecking(false)} /> : null;
  const t = face.tuning;
  const look = lookDirection(f, t);
  const copy = async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(t, null, 2)); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ }
  };

  return (
    <aside className="face-debug">
      <div className="fd-head">
        <strong>Face debug</strong>
        <span className="muted small">{face.engine ?? face.status} | {fps} fps | {f.faceFound ? 'face' : 'no face'}</span>
        <button onClick={() => setOpen(false)}>x</button>
      </div>

      {checking && <DirectionCheck face={face} onClose={() => setChecking(false)} />}
      <div className="row">
        <button className="primary" onClick={() => setChecking(true)}>Run direction check</button>
        <label className="fd-flip"><input type="checkbox" checked={showCam} onChange={e => setShowCam(e.target.checked)} /> show camera</label>
      </div>
      {showCam && <CameraPreview face={face} />}
      {face.status === 'live' && face.calibration && face.calibration !== NO_CALIBRATION && gazeTrust(face.calibration) < 0.7 && (
        <p className="fd-note">Eye readings are jumpy (glasses glare or low light?), so head direction counts more for you.</p>
      )}
      <p className="muted small">gestures: {face.gestureStatus}{f.gesture ? ` (${f.waving ? 'Wave' : f.gesture}${f.gestureSide ? `, ${f.gestureSide === 'l' ? 'left' : 'right'}` : ''})` : ''}</p>
      <div className={`fd-away ${f.lookingAway ? 'on' : ''}`}>{f.lookingAway ? 'LOOKING AWAY' : 'looking at screen'}</div>
      <Bar label="look side" value={look.side} signed lo={-t.awaySide} hi={t.awaySide} />
      <Bar label="look up/down" value={look.vertical} signed lo={-t.awayDown} hi={t.awayUp} />

      <Bar label="smile" value={f.smile} />
      <Bar label="mouth open" value={f.mouthOpen} />
      <Bar label="mouth wide" value={f.mouthWide ?? 0} />
      <Bar label="lips rounded" value={f.mouthPucker ?? 0} />
      <Bar label="blink L" value={f.blinkL} />
      <Bar label="blink R" value={f.blinkR} />
      <Bar label="brow up" value={f.browUp} />
      <Bar label="frown" value={f.browDown} />
      <Bar label="eyes x" value={f.gazeX} signed />
      <Bar label="eyes y" value={f.gazeY} signed />
      <Bar label={`yaw ${deg(f.headYaw)}°`} value={f.headYaw} signed />
      <Bar label={`pitch ${deg(f.headPitch)}°`} value={f.headPitch} signed />
      <Bar label={`tilt ${deg(f.headRoll)}°`} value={f.headRoll} signed />
      <p className="muted small">
        Check: turn head to your right, yaw dot moves right. Look up, pitch right. Tilt head to your right, tilt right.
        Wrong way? Run the direction check, or tick its "flip" box under Tuning.
      </p>

      <div className="row">
        <button disabled={face.status !== 'live' || face.calibrating} onClick={() => face.calibrate()}>
          {face.calibrating ? 'Hold still...' : 'Recalibrate (look at screen)'}
        </button>
        <button onClick={() => setShowTuning(s => !s)}>{showTuning ? 'Hide tuning' : 'Tuning'}</button>
      </div>

      <TrackedCues source={face.frames} />
      <Clips face={face} />

      {showTuning && (
        <div className="fd-tuning">
          <div className="row">
            <Flip label="yaw" k="signYaw" face={face} />
            <Flip label="pitch" k="signPitch" face={face} />
            <Flip label="tilt" k="signRoll" face={face} />
            <label className="fd-flip">
              <input type="checkbox" checked={t.signGazeX === -1} onChange={e => face.setTuning({ signGazeX: e.target.checked ? -1 : 1 })} />
              flip eyes
            </label>
            <label className="fd-flip">
              <input type="checkbox" checked={t.swapEyes} onChange={e => face.setTuning({ swapEyes: e.target.checked })} />
              swap L/R eye
            </label>
          </div>
          <Slider label="away side" k="awaySide" min={0.1} max={0.8} face={face} />
          <Slider label="away up" k="awayUp" min={0.1} max={0.8} face={face} />
          <Slider label="away down" k="awayDown" min={0.1} max={0.8} face={face} />
          <Slider label="eye weight x" k="eyeWeightX" min={0} max={1.2} face={face} />
          <Slider label="eye weight y" k="eyeWeightY" min={0} max={1.2} face={face} />
          <label className="fd-flip">
            <input type="checkbox" checked={t.eyesClosedIsAway} onChange={e => face.setTuning({ eyesClosedIsAway: e.target.checked })} />
            eyes closed counts as away
          </label>
          <label className="fd-flip">
            <input type="checkbox" checked={t.gestures} onChange={e => face.setTuning({ gestures: e.target.checked })} />
            hand gestures (restart camera to load)
          </label>
          <div className="row">
            <button onClick={copy}>{copied ? 'Copied' : 'Copy settings'}</button>
            <button onClick={face.resetTuning}>Reset</button>
            <button onClick={face.resetCalibration} disabled={!face.calibration}>Clear calibration</button>
          </div>
          <p className="muted small">Smaller "away" = more sensitive. Settings save on this laptop.</p>
        </div>
      )}
    </aside>
  );
}
