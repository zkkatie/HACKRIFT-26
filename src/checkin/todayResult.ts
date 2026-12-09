// "How was today, compared with YOUR usual?" Uses the team's personal pattern model (patternModel.ts):
// your own earlier check-ins are the baseline, today is scored against them. Plain words, no diagnosis.
import type { CheckInEntry } from '../contracts';
import { fitModel, learnThreshold, MIN_DAYS_TO_LEARN, scoreDay, type Driver } from './patternModel';

const BASELINE_DAYS = 28;

type Key = 'mood' | 'energy' | 'smileAvg' | 'lookAwayRatio' | 'expressiveness' | 'headDownRatio' | 'blinkRate';
/** How to describe each signal. worse: which direction is "harder"; camera: comes from the face, not a tap. */
export const SIGNALS: { key: Key; label: string; worse: 1 | -1; camera: boolean; up: string; down: string }[] = [
  { key: 'mood', label: 'Mood', worse: -1, camera: false, up: 'higher than usual', down: 'lower than usual' },
  { key: 'energy', label: 'Energy', worse: -1, camera: false, up: 'higher than usual', down: 'lower than usual' },
  { key: 'smileAvg', label: 'Smiling', worse: -1, camera: true, up: 'more than usual', down: 'less than usual' },
  { key: 'lookAwayRatio', label: 'Looking away', worse: 1, camera: true, up: 'more than usual', down: 'less than usual' },
  { key: 'expressiveness', label: 'Face movement', worse: -1, camera: true, up: 'more than usual', down: 'less than usual' },
  { key: 'headDownRatio', label: 'Head down', worse: 1, camera: true, up: 'more than usual', down: 'less than usual' },
  { key: 'blinkRate', label: 'Blinking', worse: 1, camera: true, up: 'more than usual', down: 'less than usual' },
];

export interface SignalRow { key: Key; label: string; camera: boolean; text: string; tone: 'usual' | 'harder' | 'brighter'; swings: number }
export type TodayResult =
  | { kind: 'learning'; daysLeft: number; usedCamera: boolean }
  | { kind: 'typical' | 'unusual'; score: number; threshold: number; drivers: Driver[]; rows: SignalRow[]; learnedFrom: number; usedCamera: boolean };

const usedCamera = (e: CheckInEntry) => e.expressiveness !== undefined || e.smileAvg > 0 || e.lookAwayRatio > 0;

/** Compare today's check-in with the days before it. */
export function compareToday(entries: CheckInEntry[], today: CheckInEntry): TodayResult {
  const past = entries.filter(e => e.date < today.date).sort((a, b) => a.date.localeCompare(b.date)).slice(-BASELINE_DAYS);
  if (past.length < MIN_DAYS_TO_LEARN) return { kind: 'learning', daysLeft: MIN_DAYS_TO_LEARN - past.length, usedCamera: usedCamera(today) };
  const model = fitModel(past);
  const threshold = learnThreshold(past);
  const { score, drivers } = scoreDay(model, today);
  const rows: SignalRow[] = [];
  for (const s of SIGNALS) {
    const st = model.stats[s.key], x = today[s.key];
    if (!st || typeof x !== 'number') continue;
    const z = (x - st.center) / st.scale;           // in your usual day-to-day swings
    const harder = z * s.worse;
    const tone = Math.abs(z) < 1 ? 'usual' : harder > 0 ? 'harder' : 'brighter';
    const text = tone === 'usual' ? 'about your usual' : `${Math.abs(z) >= 2 ? 'a lot ' : 'a bit '}${z > 0 ? s.up : s.down}`;
    rows.push({ key: s.key, label: s.label, camera: s.camera, text, tone, swings: Math.round(z * 10) / 10 });
  }
  return { kind: score > threshold ? 'unusual' : 'typical', score, threshold, drivers, rows, learnedFrom: past.length, usedCamera: usedCamera(today) };
}
