// Live non-verbal cue chips plus a running summary. Describes behaviour, never emotions.
import { useRef } from 'react';
import type { ExpressionFrame } from '../contracts';
import { useExpressionFrame, type ExpressionSource } from './expressionStore';
import { CueDetector, CUES, summariseCues, type CueSnapshot } from './cues';

const EMPTY: CueSnapshot = { active: [], counts: {}, blinkRate: null };

/**
 * Feeds every new frame to a detector. Change `resetKey` to start counting from zero (e.g. a new call).
 * Computed during render (no setState in an effect): frames arrive ~30 times a second, and an effect that
 * sets state on each one makes React think it's an infinite loop.
 */
export function useCues(frame: ExpressionFrame, resetKey: unknown = 0): CueSnapshot {
  const det = useRef<CueDetector | null>(null);
  const key = useRef<unknown>(Symbol('none'));
  const lastT = useRef(-1);
  const snap = useRef(EMPTY);
  if (key.current !== resetKey || !det.current) {
    key.current = resetKey; det.current = new CueDetector(); lastT.current = -1; snap.current = EMPTY;
  }
  if (frame.t && frame.t !== lastT.current) {   // once per new frame, even if React renders twice
    lastT.current = frame.t;
    snap.current = det.current.update(frame);
  }
  return snap.current;
}

export function CuePanel({ frame, title = 'Non-verbal cues', resetKey }: { frame: ExpressionFrame; title?: string; resetKey?: unknown }) {
  const snap = useCues(frame, resetKey);
  return (
    <div className="cue-panel">
      <div className="cue-head"><strong>{title}</strong>
        {snap.blinkRate !== null && <span className="muted small">{Math.round(snap.blinkRate)} blinks/min</span>}
      </div>
      <div className="cue-chips">
        {snap.active.length === 0 && <span className="muted small">Nothing right now</span>}
        {snap.active.map(id => <span key={id} className="cue-chip">{CUES[id].emoji} {CUES[id].label}</span>)}
      </div>
      <p className="muted small">So far: {summariseCues(snap.counts)}</p>
      <p className="muted small cue-note">What the camera sees, not what someone feels. Ask, don't assume.</p>
    </div>
  );
}

export function TrackedCues({ source, title }: { source: ExpressionSource; title?: string }) {
  const frame = useExpressionFrame(source);
  return <CuePanel frame={frame} title={title} />;
}
