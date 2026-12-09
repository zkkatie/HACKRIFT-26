// P5 add-on: "share my week" UI. The sender chooses, sees exactly what will be shared, and can stop at any time.
import { useMemo, useState } from 'react';
import type { CheckInEntry } from '../contracts';
import { STATUS_TEXT, buildWeekSummary, dateRange, weekAsText, weekDates, weekday, type WeekSummary } from './weekSummary';
import './share.css';

/** Sharing state for one call. `outgoing` is what to send right now: the summary, or null when not sharing. */
export function useWeekShare(entries: CheckInEntry[]) {
  const [sharing, setSharing] = useState(false);
  const [withNotes, setWithNotes] = useState(false);
  const week = useMemo(() => {
    const w = buildWeekSummary(entries, { includeNotes: withNotes });
    return w.days.length ? w : null;
  }, [entries, withNotes]);
  const hasNotes = useMemo(() => entries.some(e => e.note?.trim()), [entries]);
  return { week, sharing, setSharing, withNotes, setWithNotes, hasNotes, outgoing: sharing ? week : null };
}

type Share = ReturnType<typeof useWeekShare>;

export function ShareWeekPanel({ share, connected }: { share: Share; connected: boolean }) {
  const { week, sharing, setSharing, withNotes, setWithNotes, hasNotes } = share;
  const [copied, setCopied] = useState<'copied' | 'manual' | null>(null);
  const text = week ? weekAsText(week) : '';
  const canShareSheet = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied('copied'); }
    catch { setCopied('manual'); } // clipboard is blocked on plain-http LAN pages: show the text to copy by hand
  };
  const shareSheet = () => navigator.share({ title: 'My week', text }).catch(() => { /* user closed the sheet */ });

  if (!week) {
    return (
      <section className="ws-panel" aria-labelledby="ws-title">
        <h3 id="ws-title">Share my week</h3>
        <p className="ws-empty">No check-ins in the last 7 days yet. After a check-in, you can show how your week went to the person you call.</p>
      </section>
    );
  }

  return (
    <section className="ws-panel" aria-labelledby="ws-title">
      <h3 id="ws-title">Share my week</h3>
      <label className="ws-check">
        <input type="checkbox" checked={sharing} onChange={e => setSharing(e.target.checked)} />
        Show my week to the person I'm calling
        {connected && <span className={`ws-pill ${sharing ? 'on' : ''}`} role="status">{sharing ? 'Sharing now' : 'Not shared'}</span>}
      </label>
      {hasNotes && (
        <label className="ws-check">
          <input type="checkbox" checked={withNotes} onChange={e => setWithNotes(e.target.checked)} />
          Include my notes (up to the last 3)
        </label>
      )}
      <details className="ws-preview">
        <summary>See exactly what they'll see</summary>
        <WeekCard week={week} title="My week" />
      </details>
      <div className="ws-text">
        <span>Or send it yourself:</span>
        <button onClick={copy}>{copied === 'copied' ? 'Copied' : 'Copy as text'}</button>
        {canShareSheet && <button onClick={shareSheet}>Send…</button>}
      </div>
      {copied === 'manual' && (
        <textarea className="ws-manual" readOnly rows={9} value={text} aria-label="Your week as text" onFocus={e => e.currentTarget.select()} />
      )}
    </section>
  );
}

/** The summary as a card. The sender sees it as a preview; the other person sees it during the call. */
export function WeekCard({ week, title }: { week: WeekSummary; title: string }) {
  const byDate = new Map(week.days.map(d => [d.date, d]));
  return (
    <article className="ws-card" aria-label={title}>
      <header><strong>{title}</strong><span className="ws-facts">{dateRange(week)} · {week.days.length} of 7 days</span></header>
      <div className="ws-days" role="img" aria-label={`Mood each day: ${week.days.map(d => `${weekday(d.date)} ${d.mood} of 5`).join(', ')}`}>
        {weekDates(week).map(date => {
          const d = byDate.get(date);
          return (
            <div key={date} className="ws-day" title={d ? `Mood ${d.mood}/5 · energy ${d.energy}/5` : 'No check-in'}>
              <div className="ws-bar">{d ? <span className={`s${d.mood}`} style={{ height: `${20 + (d.mood - 1) * 20}%` }} /> : <i />}</div>
              {weekday(date)}
            </div>
          );
        })}
      </div>
      <p className={`ws-status ${week.status}`}>{STATUS_TEXT[week.status]}</p>
      {week.reasons.length > 0 && <ul>{week.reasons.map(r => <li key={r}>{r}</li>)}</ul>}
      {week.notes.length > 0 && (
        <div className="ws-notes">
          {week.notes.map(n => <blockquote key={n.date}><span>{weekday(n.date)}</span>{n.text}</blockquote>)}
        </div>
      )}
      <p className="ws-facts">Compared only with their own usual. A self check-in, not a diagnosis.</p>
    </article>
  );
}
