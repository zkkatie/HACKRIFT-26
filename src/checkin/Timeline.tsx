// P3: timeline of check-ins + current trend with the reason shown.
import type { CheckInEntry, TrendResult } from '../contracts';
import { composite } from './baseline';

const LABEL: Record<TrendResult['status'], string> = {
  'not-enough-data': 'Getting to know you',
  steady: 'Steady',
  lower: 'A bit lower than usual',
  'much-lower': 'Noticeably lower than usual',
};

export function TrendCard({ trend }: { trend: TrendResult }) {
  return (
    <div className={`card trend ${trend.status}`}>
      <h3>{LABEL[trend.status]}</h3>
      <ul>{trend.reasons.map(r => <li key={r}>{r}</li>)}</ul>
      <p className="muted small">Compared with your own last 2 weeks. This is not a diagnosis.</p>
    </div>
  );
}

export function Timeline({ entries }: { entries: CheckInEntry[] }) {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date)).slice(-14);
  return (
    <div className="card">
      <h3>Last 2 weeks</h3>
      <div className="bars">
        {sorted.map(e => (
          <div key={e.date} className="bar" title={`${e.date} · mood ${e.mood} · energy ${e.energy}`}>
            <div style={{ height: `${Math.round(composite(e) * 100)}%` }} />
            <span>{e.date.slice(8)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
