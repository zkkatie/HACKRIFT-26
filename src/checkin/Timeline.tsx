// P3: timeline of check-ins + current trend with the reason shown.
import type { CheckInEntry, TrendResult } from '../contracts';
import { BASELINE_WINDOW, composite, MIN_BASELINE_DAYS, RECENT_DAYS, usualRange } from './baseline';
import { analysePattern } from './patternModel';

const LABEL: Record<TrendResult['status'], string> = {
  'not-enough-data': 'Getting to know you',
  steady: 'Steady',
  lower: 'A bit lower than usual',
  'much-lower': 'Noticeably lower than usual',
};

/** What the personal pattern model found, in plain words. */
function PatternNote({ p }: { p: NonNullable<TrendResult['pattern']> }) {
  const words = p.drivers.map(d => d.words);
  const list = words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0];
  return (
    <div className="pattern-note">
      <strong>Pattern AI:</strong>{' '}
      {p.recentUnusual === 0
        ? `the last ${p.recentDays} days look normal for you.`
        : <>unusual for you on <b>{p.recentUnusual} of the last {p.recentDays} days</b>{list ? <>, mostly {list}</> : null}.</>}
      <span className="muted small"> Learned from your own {p.learnedFrom} earlier days, on this device.</span>
    </div>
  );
}

export function TrendCard({ trend }: { trend: TrendResult }) {
  return (
    <div className={`card trend ${trend.status}`}>
      <h3>{LABEL[trend.status]}</h3>
      <ul>{trend.reasons.map(r => <li key={r}>{r}</li>)}</ul>
      {trend.pattern && <PatternNote p={trend.pattern} />}
      <p className="muted small">Compared with your own last 2 weeks. This is not a diagnosis.</p>
    </div>
  );
}

/** Short weekday + day, e.g. "Mon 8". Dates are stored as YYYY-MM-DD in local time. */
function dayLabel(date: string) {
  const d = new Date(`${date}T12:00:00`);
  return { wd: d.toLocaleDateString(undefined, { weekday: 'short' }), day: String(d.getDate()) };
}

/**
 * Two-week chart. The shaded band is YOUR usual range (your own average, give or take a normal day).
 * Days under the band are marked, and the last few days (the ones the trend is about) are outlined.
 */
export function Timeline({ entries }: { entries: CheckInEntry[] }) {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date)).slice(-14);
  if (sorted.length === 0) {
    return (
      <div className="card">
        <h3>Last 2 weeks</h3>
        <p className="muted">No check-ins yet. Each one takes 30 seconds, and the chart fills in day by day.</p>
      </div>
    );
  }
  const range = usualRange(entries);
  // Dots come from the pattern model when it has learned enough; it looks at every signal, not just the score.
  const pattern = analysePattern(entries, RECENT_DAYS, BASELINE_WINDOW);
  const patternDays = pattern ? new Map(pattern.days.map(d => [d.date, d])) : null;
  // Narrower drawing = bigger text when the chart is squeezed onto a phone.
  const W = 520, H = 190, top = 16, bottom = 38, left = 6, right = 6;
  const plotH = H - top - bottom;
  const slot = (W - left - right) / 14;
  // Scale to the data (with headroom) so the bars use the space instead of bunching at the top.
  const vMax = Math.min(1, Math.max(range?.hi ?? 0, ...sorted.map(composite)) + 0.08);
  const y = (v: number) => top + (1 - v / vMax) * plotH;
  const recentFrom = sorted.length - RECENT_DAYS;
  const below = (v: number) => range !== null && v < range.lo;
  const nBelowRecent = sorted.slice(recentFrom).filter(e => below(composite(e))).length;

  return (
    <div className="card">
      <h3>Last 2 weeks</h3>
      <svg className="timeline" viewBox={`0 0 ${W} ${H}`} role="img"
        aria-label={`Check-in scores for the last ${sorted.length} days${range ? `; ${nBelowRecent} of the last ${RECENT_DAYS} days were below your usual range` : ''}`}>
        {range && (
          <g>
            <rect x={left} y={y(range.hi)} width={W - left - right} height={Math.max(2, y(range.lo) - y(range.hi))} className="tl-band" />
            <line x1={left} x2={W - right} y1={y(range.mean)} y2={y(range.mean)} className="tl-mean" />
          </g>
        )}
        {sorted.map((e, i) => {
          const v = composite(e), x = left + i * slot + slot * 0.18, w = slot * 0.64;
          const low = below(v), recent = i >= recentFrom && range !== null;
          const flagged = patternDays ? patternDays.get(e.date)?.unusual ?? false : low;
          const { wd, day } = dayLabel(e.date);
          return (
            <g key={e.date}>
              <title>{`${e.date}: mood ${e.mood}/5, energy ${e.energy}/5${low ? ', below your usual range' : ''}${flagged && patternDays ? `, unusual for you (${patternDays.get(e.date)?.drivers.map(d => d.words).join(', ') || 'several small changes'})` : ''}`}</title>
              <rect x={x} y={y(v)} width={w} height={Math.max(3, y(0) - y(v))} rx={5}
                className={`tl-bar${low ? ' low' : ''}${recent ? ' recent' : ''}`} />
              {flagged && <circle cx={x + w / 2} cy={y(v) - 9} r={4} className="tl-dot" />}
              <text x={x + w / 2} y={H - bottom + 16} className="tl-day">{day}</text>
              <text x={x + w / 2} y={H - bottom + 30} className="tl-wd">{wd}</text>
            </g>
          );
        })}
      </svg>
      <div className="tl-legend muted small">
        {range
          ? <>
              <span className="tl-item"><span className="tl-key band" /> Your usual range</span>
              <span className="tl-item"><span className="tl-key low" /> Below your usual</span>
              <span className="tl-item"><span className="tl-key recent" /> Last {RECENT_DAYS} days</span>
              {patternDays && <span className="tl-item"><span className="tl-key dot" /> Unusual for you (pattern AI)</span>}
            </>
          : <>Your usual range appears after {MIN_BASELINE_DAYS + RECENT_DAYS} check-ins.</>}
      </div>
    </div>
  );
}
