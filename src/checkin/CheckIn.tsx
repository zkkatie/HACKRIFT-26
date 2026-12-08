// P3: the ~30 second daily check-in. Taps + optional note; face signals sampled while it runs.
import { useEffect, useRef, useState } from 'react';
import type { CheckInEntry, ExpressionFrame, SafetyResult } from '../contracts';
import { checkText } from '../safety/crisisFilter';

const DURATION_S = 30;

interface Props {
  subscribe: (l: (f: ExpressionFrame) => void) => () => void;
  /** `safety` is the crisis filter's verdict on the note; App routes on it (P5). */
  onDone: (e: CheckInEntry, safety: SafetyResult) => void;
}

export function CheckIn({ subscribe, onDone }: Props) {
  const [mood, setMood] = useState(0);
  const [energy, setEnergy] = useState(0);
  const [note, setNote] = useState('');
  const [left, setLeft] = useState(DURATION_S);
  const stats = useRef({ n: 0, smile: 0, away: 0 });

  useEffect(() => subscribe(f => {
    stats.current.n++;
    stats.current.smile += f.faceFound ? f.smile : 0;
    stats.current.away += f.lookingAway ? 1 : 0;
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
    onDone({
      date: new Date().toISOString().slice(0, 10),
      mood, energy, note: note || undefined,
      smileAvg: n ? smile / n : 0,
      lookAwayRatio: n ? away / n : 0,
    }, safety);
  };

  const Scale = ({ value, set, label }: { value: number; set: (n: number) => void; label: string }) => (
    <div className="scale">
      <span>{label}</span>
      {[1, 2, 3, 4, 5].map(n => (
        <button key={n} className={value === n ? 'on' : ''} onClick={() => set(n)}>{n}</button>
      ))}
    </div>
  );

  return (
    <div className="card">
      <h2>Daily check-in <small>{left > 0 ? `${left}s` : 'done'}</small></h2>
      <p className="muted">Just talk to your pet or tap. Nothing leaves this device.</p>
      <Scale label="Mood" value={mood} set={setMood} />
      <Scale label="Energy" value={energy} set={setEnergy} />
      <textarea placeholder="Anything on your mind? (optional)" value={note} onChange={e => setNote(e.target.value)} />
      {/* TODO(P3): optional voice check-in via Web Speech API -> note */}
      <button className="primary" disabled={!mood || !energy} onClick={submit}>Save check-in</button>
    </div>
  );
}
