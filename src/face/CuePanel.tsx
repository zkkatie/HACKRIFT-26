// Live non-verbal cue chips plus a running summary. Describes visible behaviour.
import { memo, useEffect, useState } from 'react';
import type { ExpressionFrame } from '../contracts';
import type { ExpressionSource } from './expressionStore';
import { CueDetector, CUES, EMPTY_CUES, summariseCues, type CueSnapshot } from './cues';

export const TrackedCues = memo(function TrackedCues({ source, title = 'Non-verbal cues' }: { source: ExpressionSource; title?: string }) {
  const [snapshot, setSnapshot] = useState<CueSnapshot>(EMPTY_CUES);
  useEffect(() => {
    let detector = new CueDetector();
    let previous = EMPTY_CUES;
    const update = (frame: ExpressionFrame) => {
      if (!frame.t) detector = new CueDetector();
      const next = frame.t ? detector.update(frame) : EMPTY_CUES;
      if (next !== previous) {
        previous = next;
        setSnapshot(next);
      }
    };
    setSnapshot(EMPTY_CUES);
    update(source.getSnapshot());
    return source.subscribe(update);
  }, [source]);

  return (
    <div className="cue-panel">
      <div className="cue-head"><strong>{title}</strong>
        {snapshot.blinkRate !== null && <span className="muted small">{snapshot.blinkRate} blinks/min</span>}
      </div>
      <div className="cue-chips">
        {snapshot.active.length === 0 && <span className="muted small">Nothing right now</span>}
        {snapshot.active.map(id => <span key={id} className="cue-chip"
          title={id === 'talking' ? 'Estimated from repeated mouth movement' : undefined}>{CUES[id].emoji} {CUES[id].label}</span>)}
      </div>
      <p className="muted small">So far: {summariseCues(snapshot.counts)}</p>
      <p className="muted small cue-note">What the camera sees, not what someone feels. Ask, don't assume.</p>
    </div>
  );
});
