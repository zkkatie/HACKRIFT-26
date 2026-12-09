// P3: compare the user to THEIR OWN baseline. Rule-based + explainable on purpose (judges will ask "why").
import type { CheckInEntry, TrendResult } from '../contracts';
import { analysePattern } from './patternModel';

export const MIN_BASELINE_DAYS = 5;
export const RECENT_DAYS = 3;
export const BASELINE_WINDOW = 14;

const norm = (v: number) => (v - 1) / 4; // 1..5 -> 0..1

/** Single 0..1 wellbeing-signal score for one check-in. Weights are a starting point — tune. */
export function composite(e: CheckInEntry): number {
  return 0.4 * norm(e.mood) + 0.2 * norm(e.energy) + 0.25 * e.smileAvg + 0.15 * (1 - e.lookAwayRatio);
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const sd = (xs: number[]) => { const m = mean(xs); return Math.sqrt(mean(xs.map(x => (x - m) ** 2))); };

export function computeTrend(entries: CheckInEntry[]): TrendResult {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const recent = sorted.slice(-RECENT_DAYS);
  const base = sorted.slice(0, -RECENT_DAYS).slice(-BASELINE_WINDOW);

  if (base.length < MIN_BASELINE_DAYS || recent.length < RECENT_DAYS) {
    const need = MIN_BASELINE_DAYS + RECENT_DAYS;
    const n = sorted.length;
    const msg = n === 0
      ? `Do a check-in each day. After ${need} days it knows what's normal for you.`
      : `Still learning what's normal for you: ${n} of ${need} check-ins so far.`;
    return { status: 'not-enough-data', z: 0, reasons: [msg], daysOfData: n };
  }

  const baseScores = base.map(composite);
  const z = (mean(recent.map(composite)) - mean(baseScores)) / Math.max(sd(baseScores), 0.05);

  // Explain which signals moved, each against its own baseline.
  const reasons: string[] = [];
  const cmp = (label: string, pick: (e: CheckInEntry) => number, lowerIsWorse: boolean, threshold: number, fmt: (d: number) => string) => {
    const d = mean(recent.map(pick)) - mean(base.map(pick));
    if (lowerIsWorse ? d <= -threshold : d >= threshold) reasons.push(`${label} ${fmt(d)} than your usual`);
  };
  cmp('Mood has been', e => e.mood, true, 0.75, () => 'lower');
  cmp('Energy has been', e => e.energy, true, 0.75, () => 'lower');
  cmp('You smiled', e => e.smileAvg, true, 0.1, d => `${Math.round(Math.abs(d) * 100)}% less`);
  cmp('You looked away', e => e.lookAwayRatio, false, 0.1, d => `${Math.round(Math.abs(d) * 100)}% more`);
  // Optional face signals (P1). Only compared when both windows actually have them.
  const cmpOpt = (label: string, pick: (e: CheckInEntry) => number | undefined, lowerIsWorse: boolean, threshold: number, word: string) => {
    const r = recent.map(pick).filter((v): v is number => v !== undefined);
    const b = base.map(pick).filter((v): v is number => v !== undefined);
    if (r.length < 2 || b.length < MIN_BASELINE_DAYS) return;
    const d = mean(r) - mean(b);
    if (lowerIsWorse ? d <= -threshold : d >= threshold) reasons.push(`${label} ${word} than your usual`);
  };
  cmpOpt('Your face has been', e => e.expressiveness, true, 0.12, 'less animated');
  cmpOpt('Your head was down', e => e.headDownRatio, false, 0.15, 'more often');
  cmpOpt('You blinked', e => e.blinkRate, false, 8, 'noticeably more');

  const status = z <= -2 ? 'much-lower' : z <= -1 ? 'lower' : 'steady';
  if (status === 'steady') reasons.splice(0, reasons.length, 'Pretty close to your usual.');
  const pattern = analysePattern(sorted, RECENT_DAYS, BASELINE_WINDOW) ?? undefined;
  return { status, z, reasons, daysOfData: sorted.length, pattern };
}

/**
 * The "usual range" the chart shades: your baseline average, give or take 1.5 normal-day swings (SD).
 * 1.5 rather than 1 so ordinary off days aren't flagged; only clear dips fall below it.
 */
export function usualRange(entries: CheckInEntry[]): { lo: number; hi: number; mean: number } | null {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const base = sorted.slice(0, -RECENT_DAYS).slice(-BASELINE_WINDOW);
  if (base.length < MIN_BASELINE_DAYS) return null;
  const scores = base.map(composite);
  const m = mean(scores), s = Math.max(sd(scores), 0.05);
  return { lo: Math.max(0, m - 1.5 * s), hi: Math.min(1, m + 1.5 * s), mean: m };
}
