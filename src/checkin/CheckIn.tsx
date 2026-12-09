// P3: the ~30 second daily check-in. Taps + optional note; face signals sampled while it runs.
import { useEffect, useRef, useState } from 'react';
import type { CheckInEntry, ExpressionFrame, SafetyResult } from '../contracts';
import { checkText } from '../safety/crisisFilter';
import { FaceSignalAccumulator } from '../face/wellbeing'; // P1: blink rate, expressiveness, head-down
import { VoiceNote } from './VoiceNote';

const DURATION_S = 30;

interface Props {
  subscribe: (l: (f: ExpressionFrame) => void) => () => void;
  /** `safety` is the crisis filter's verdict on the note; App routes on it (P5). */
  onDone: (e: CheckInEntry, safety: SafetyResult) => void;
}

function Scale({ value, set, label }: { value: number; set: (n: number) => void; label: string }) {
  return (
    <div className="scale" role="group" aria-label={label}>
      <span>{label}</span>
      {[1, 2, 3, 4, 5].map(n => (
        <button key={n} className={value === n ? 'on' : ''} aria-pressed={value === n} onClick={() => set(n)}>{n}</button>
      ))}
    </div>
  );
}

export function CheckIn({ subscribe, onDone }: Props) {
  const [mood, setMood] = useState(0);
  const [energy, setEnergy] = useState(0);
  const [note, setNote] = useState('');
  const [left, setLeft] = useState(DURATION_S);
  const stats = useRef({ n: 0, smile: 0, away: 0 });
  const signals = useRef(new FaceSignalAccumulator());

  // Practice face / demo replays are not you: never let them into your baseline.
  const [sawSynthetic, setSawSynthetic] = useState(false);
  useEffect(() => subscribe(f => {
    if (!f.t) return;
    if (f.synthetic) { setSawSynthetic(true); return; }
    stats.current.n++;
    stats.current.smile += f.faceFound ? f.smile : 0;
    stats.current.away += f.lookingAway ? 1 : 0;
    signals.current.add(f);
  }), [subscribe]);

  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft(l => l - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);

  const submit = () => {
    // Safety first: free text is checked before it is stored or sent anywhere.
    const safety = checkText(note);
    const { n, smile, away } = stats.current;
    const today = new Date();
    const date = [today.getFullYear(), today.getMonth() + 1, today.getDate()]
      .map(part => String(part).padStart(2, '0')).join('-');
    onDone({
      date,
      mood, energy, note: note || undefined,
      smileAvg: n ? smile / n : 0,
      lookAwayRatio: n ? away / n : 0,
      ...(signals.current.result() ?? {}), // only if the face was visible long enough
    }, safety);
  };

  return (
    <div className="card">
      <h2>Daily check-in <small>{left > 0 ? `${left}s` : 'done'}</small></h2>
      <p className="muted">Just talk to your pet or tap. Nothing leaves this device.</p>
      {sawSynthetic && <p className="muted small" role="status">Practice face is on, so only your taps are saved. Your face is compared with your usual only with the real camera.</p>}
      <Scale label="Mood" value={mood} set={setMood} />
      <Scale label="Energy" value={energy} set={setEnergy} />
      <textarea placeholder="Anything on your mind? (optional)" value={note} onChange={e => setNote(e.target.value)} />
      {/* Voice note: on-device Whisper, not the Web Speech API (Chrome sends that audio to Google's servers). */}
      <VoiceNote onText={t => setNote(n => (n ? `${n.trim()} ${t}` : t))} />
      <button className="primary" disabled={!mood || !energy} onClick={submit}>Save check-in</button>
    </div>
  );
}
