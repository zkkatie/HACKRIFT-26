// P5: "who to reach out to" screen. In crisis mode, crisis lines + emergency go first.
import { EMERGENCY, SG_RESOURCES } from './resources';

export function ReachOut({ crisis = false, onCallAsPet }: { crisis?: boolean; onCallAsPet: () => void }) {
  const list = crisis ? [...SG_RESOURCES].sort((a, b) => Number(!!b.crisis) - Number(!!a.crisis)) : SG_RESOURCES;
  return (
    <div className="card">
      {crisis && (
        <div className="crisis-banner">
          <strong>You don't have to go through this alone.</strong>
          <p>{EMERGENCY.label}: {EMERGENCY.how}</p>
        </div>
      )}
      <h2>Who to reach out to</h2>
      <table className="resources">
        <thead><tr><th>Who</th><th>How</th><th>Hours</th><th>Cost</th><th>Wait</th></tr></thead>
        <tbody>
          {list.map(r => (
            <tr key={r.id}>
              <td><strong>{r.name}</strong><br /><span className="muted small">{r.who}</span></td>
              <td>{r.href ? <a href={r.href}>{r.how}</a> : r.how}</td>
              <td>{r.hours}</td><td>{r.cost}</td><td>{r.wait}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button className="primary" onClick={onCallAsPet}>Talk to someone as your pet</button>
    </div>
  );
}
