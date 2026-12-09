// Demo data for the stage: two steady weeks ending yesterday, so TODAY's live check-in is compared against them.
// (mockHistory.ts already has a week with a dip in it; this one has no dip, so the live check-in is the story.)
import type { CheckInEntry } from '../contracts';

export function steadyWeeks(days = 14, today = new Date()): CheckInEntry[] {
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const out: CheckInEntry[] = [];
  for (let i = days; i >= 1; i--) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    out.push({
      date: d.toISOString().slice(0, 10),
      mood: 3 + Math.round(rnd()), energy: 3 + Math.round(rnd()),
      smileAvg: 0.36 + rnd() * 0.12, lookAwayRatio: 0.08 + rnd() * 0.08,
      expressiveness: 0.48 + rnd() * 0.1, headDownRatio: 0.06 + rnd() * 0.06, blinkRate: 15 + rnd() * 4,
    });
  }
  return out;
}

/** A heavy day, for previewing the result card without acting it out. */
export function heavyDay(today = new Date()): CheckInEntry {
  return { date: today.toISOString().slice(0, 10), mood: 2, energy: 2, smileAvg: 0.1, lookAwayRatio: 0.42, expressiveness: 0.24, headDownRatio: 0.38, blinkRate: 17 };
}
