// P3: deterministic 2-week demo history — steady, then a dip in the last few days.
import type { CheckInEntry } from '../contracts';

export function mockHistory(days = 14, today = new Date()): CheckInEntry[] {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const out: CheckInEntry[] = [];
  for (let i = days; i >= 1; i--) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    const dip = i <= 3;
    out.push({
      date: d.toISOString().slice(0, 10),
      mood: dip ? 2 : 3 + Math.round(rnd()),
      energy: dip ? 2 : 3 + Math.round(rnd()),
      smileAvg: dip ? 0.12 + rnd() * 0.05 : 0.35 + rnd() * 0.15,
      lookAwayRatio: dip ? 0.4 + rnd() * 0.1 : 0.1 + rnd() * 0.1,
    });
  }
  return out;
}
