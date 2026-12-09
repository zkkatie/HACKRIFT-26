// After saving a check-in: today compared with YOUR usual, and a gentle next step.
import type { CheckInEntry } from '../contracts';
import { compareToday } from './todayResult';

export function CheckInResult({ entries, today, petName, onTalk, onFriend, onGuide, onWeek, onDone, preview }: {
  entries: CheckInEntry[]; today: CheckInEntry; petName: string; preview?: boolean;
  onTalk: () => void; onFriend: () => void; onGuide: () => void; onWeek: () => void; onDone: () => void;
}) {
  const r = compareToday(entries, today);
  const heavy = r.kind === 'unusual' || today.mood <= 2;
  const title = r.kind === 'learning' ? 'Check-in saved'
    : r.kind === 'unusual' ? 'Today looks different from your usual'
    : 'A pretty usual day for you';
  return (
    <div className="cr">
      <section className={`cr-hero ${r.kind}`}>
        {preview && <span className="cr-tag">Preview, not saved</span>}
        <p className="cr-eyebrow">Today, compared with you</p>
        <h2>{title}</h2>
        <div className="cr-taps"><span>Mood <b>{today.mood}/5</b></span><span>Energy <b>{today.energy}/5</b></span></div>
        {r.kind === 'learning' && (
          <p>{petName} is still learning your usual. {r.daysLeft === 1 ? 'One more check-in' : `${r.daysLeft} more check-ins`} and I can tell you how today compares.</p>
        )}
      </section>

      {r.kind !== 'learning' && (
        <section className="cr-card">
          <h3>What changed</h3>
          <ul className="cr-rows">
            {r.rows.map(row => (
              <li key={row.key} className={row.tone}>
                <span className="cr-src" aria-label={row.camera ? 'from the camera' : 'from your tap'}>{row.camera ? 'Face' : 'Tap'}</span>
                <strong>{row.label}</strong>
                <span>{row.text}</span>
              </li>
            ))}
          </ul>
          {!r.usedCamera && <p className="cr-note">The camera was off, so only your taps were compared. Turn it on next time for the fuller picture.</p>}
          <p className="cr-note">Compared only with your own last {r.learnedFrom} check-ins. A nudge, never a diagnosis.</p>
        </section>
      )}

      {heavy ? (
        <section className="cr-next heavy">
          <h3>Days like this are a good time to talk to someone</h3>
          <p>You don’t have to explain everything. A short call as your avatar is a good start.</p>
          <div className="cr-actions">
            <button className="ui-btn primary lg" onClick={onFriend}>Call a friend as {petName}</button>
            <button className="ui-btn lg" onClick={onTalk}>Talk to a counsellor</button>
            <button className="ui-btn ghost lg" onClick={onGuide}>Get a calming tip</button>
          </div>
        </section>
      ) : (
        <section className="cr-next">
          <div className="cr-actions">
            <button className="ui-btn primary lg" onClick={onDone}>Done</button>
            <button className="ui-btn lg" onClick={onWeek}>See my week</button>
          </div>
        </section>
      )}
    </div>
  );
}
