// P3 add-on: a small personal anomaly model. It learns YOUR normal from your own check-ins, on this device.
//
// What it learns: for each signal (mood, energy, smiling, looking away, face movement, head down, blinking),
// your typical level and how much it normally swings from day to day. A day is scored by how far each signal
// moved in the "worse" direction, measured in YOUR usual swings. So if your smile is normally very steady,
// a small drop counts a lot; if it always jumps around, the same drop counts little. That per-person
// weighting is the learning: nobody is compared with anyone else.
//
// The "unusual" line is learned too: it scores each of your own past days against the rest (leave-one-out)
// and sets the bar just above your normal ups and downs. Plain statistics (median, MAD), fully explainable:
// every flag lists the signals behind it. It is not a diagnosis.
import type { CheckInEntry } from '../contracts';

type Key = 'mood' | 'energy' | 'smileAvg' | 'lookAwayRatio' | 'expressiveness' | 'headDownRatio' | 'blinkRate';

interface Feature { key: Key; worse: 1 | -1; floor: number; words: string }
// worse: -1 = lower is worse, 1 = higher is worse. floor: smallest swing we'll assume (stops tiny noise from looking huge).
const FEATURES: Feature[] = [
  { key: 'mood', worse: -1, floor: 0.5, words: 'mood lower' },
  { key: 'energy', worse: -1, floor: 0.5, words: 'energy lower' },
  { key: 'smileAvg', worse: -1, floor: 0.04, words: 'smiling less' },
  { key: 'lookAwayRatio', worse: 1, floor: 0.04, words: 'looking away more' },
  { key: 'expressiveness', worse: -1, floor: 0.03, words: 'face less animated' },
  { key: 'headDownRatio', worse: 1, floor: 0.04, words: 'head down more' },
  { key: 'blinkRate', worse: 1, floor: 3, words: 'blinking more' },
];

export const MIN_DAYS_TO_LEARN = 5;
const DEFAULT_THRESHOLD = 2;
const MIN_THRESHOLD = 1.6;

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const value = (e: CheckInEntry, k: Key) => (typeof e[k] === 'number' && Number.isFinite(e[k]) ? (e[k] as number) : undefined);

export interface PersonalModel { stats: Partial<Record<Key, { center: number; scale: number }>>; days: number }

/** Learn your normal: typical level and typical day-to-day swing for each signal you have enough data for. */
export function fitModel(days: CheckInEntry[]): PersonalModel {
  const stats: PersonalModel['stats'] = {};
  for (const f of FEATURES) {
    const xs = days.map(d => value(d, f.key)).filter((v): v is number => v !== undefined);
    if (xs.length < MIN_DAYS_TO_LEARN) continue;
    const center = median(xs);
    const mad = median(xs.map(x => Math.abs(x - center))) * 1.4826; // robust standard deviation
    stats[f.key] = { center, scale: Math.max(mad, f.floor) };
  }
  return { stats, days: days.length };
}

export interface Driver { key: Key; words: string; swings: number }

/** How unusual one day is for you (0 = typical), and which signals made it so. */
export function scoreDay(m: PersonalModel, e: CheckInEntry): { score: number; drivers: Driver[] } {
  let sum = 0, n = 0;
  const drivers: Driver[] = [];
  for (const f of FEATURES) {
    const s = m.stats[f.key], x = value(e, f.key);
    if (!s || x === undefined) continue;
    const worse = Math.min(6, Math.max(0, ((x - s.center) / s.scale) * f.worse)); // only count changes for the worse
    sum += worse * worse; n++;
    if (worse >= 1) drivers.push({ key: f.key, words: f.words, swings: worse });
  }
  drivers.sort((a, b) => b.swings - a.swings);
  return { score: n ? Math.sqrt(sum / n) * Math.sqrt(Math.min(n, 4) / 2) : 0, drivers };
}

/** Learn where "unusual" starts for you: just above how much your own past days vary (leave-one-out). */
export function learnThreshold(days: CheckInEntry[]): number {
  if (days.length < MIN_DAYS_TO_LEARN + 1) return DEFAULT_THRESHOLD;
  const scores = days.map((d, i) => scoreDay(fitModel(days.filter((_, j) => j !== i)), d).score).sort((a, b) => a - b);
  const p90 = scores[Math.min(scores.length - 1, Math.floor(scores.length * 0.9))];
  return Math.max(MIN_THRESHOLD, p90 * 1.1);
}

export interface PatternDay { date: string; score: number; unusual: boolean; drivers: Driver[] }
export interface PatternSummary {
  /** Days it learned from. */
  learnedFrom: number;
  threshold: number;
  /** Every day in the window, oldest first, scored against your normal. */
  days: PatternDay[];
  recentUnusual: number;
  recentDays: number;
  /** Signals behind the recent unusual days, most important first. */
  drivers: Driver[];
}

/**
 * Score the recent days against what was learned from the days before them.
 * Baseline days are each scored against the other baseline days, so the chart can show them honestly too.
 */
export function analysePattern(entries: CheckInEntry[], recentCount: number, window: number): PatternSummary | null {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const recent = sorted.slice(-recentCount);
  const base = sorted.slice(0, -recentCount).slice(-window);
  if (base.length < MIN_DAYS_TO_LEARN || recent.length < recentCount) return null;

  const model = fitModel(base);
  const threshold = learnThreshold(base);
  const day = (e: CheckInEntry, m: PersonalModel): PatternDay => {
    const { score, drivers } = scoreDay(m, e);
    return { date: e.date, score, unusual: score > threshold, drivers };
  };
  const baseDays = base.map((e, i) => day(e, base.length > MIN_DAYS_TO_LEARN ? fitModel(base.filter((_, j) => j !== i)) : model));
  const recentScored = recent.map(e => day(e, model));

  const total = new Map<Key, Driver>();
  for (const d of recentScored.filter(r => r.unusual)) {
    for (const dr of d.drivers) {
      const t = total.get(dr.key);
      total.set(dr.key, { ...dr, swings: (t?.swings ?? 0) + dr.swings });
    }
  }
  return {
    learnedFrom: base.length,
    threshold,
    days: [...baseDays, ...recentScored],
    recentUnusual: recentScored.filter(r => r.unusual).length,
    recentDays: recentScored.length,
    drivers: [...total.values()].sort((a, b) => b.swings - a.swings).slice(0, 3),
  };
}
