// P5 add-on: "share my week". A small, readable summary of the last 7 days that the user can choose to
// show to the person they're calling (sent over the call) or copy and send before the call.
// Only what's listed here ever leaves the device, and only when the user switches sharing on.
import type { CheckInEntry, TrendStatus } from '../contracts';
import { computeTrend } from '../checkin/baseline';

export interface WeekDay { date: string; mood: number; energy: number }
export interface WeekNote { date: string; text: string }

export interface WeekSummary {
  from: string;          // YYYY-MM-DD, first day of the 7
  to: string;            // YYYY-MM-DD, today
  days: WeekDay[];       // only days with a check-in
  status: TrendStatus;   // compared with the sender's OWN usual
  reasons: string[];     // first person: "Mood has been lower than my usual"
  notes: WeekNote[];     // empty unless the sender ticks "include my notes"
}

// Hard caps keep a summary well under the call's 4 KB message limit (see the size test).
const DAYS = 7;
const MAX_REASONS = 4;
const MAX_NOTES = 3;
const MAX_REASON_CHARS = 160;
const MAX_NOTE_CHARS = 280;
const STATUSES: TrendStatus[] = ['not-enough-data', 'steady', 'lower', 'much-lower'];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const DAY_MS = 864e5;
// Same date convention as the rest of the app (check-ins are keyed by toISOString().slice(0, 10)).
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const shiftDay = (date: string, by: number) => isoDay(new Date(Date.parse(date) + by * DAY_MS));

/** The 7 dates the summary covers, oldest first. */
export const weekDates = (w: Pick<WeekSummary, 'from'>) => Array.from({ length: DAYS }, (_, i) => shiftDay(w.from, i));

/** Trend reasons are written to the user ("your usual"). When they share them, they speak for themselves. */
export function firstPerson(reason: string): string {
  return reason.replace(/\byour usual\b/g, 'my usual').replace(/^You\b/, 'I').replace(/^Your\b/, 'My');
}

export function buildWeekSummary(entries: CheckInEntry[], { includeNotes = false, today = isoDay(new Date()) } = {}): WeekSummary {
  const from = shiftDay(today, -(DAYS - 1));
  const week = entries.filter(e => e.date >= from && e.date <= today).sort((a, b) => a.date.localeCompare(b.date));
  const trend = computeTrend(entries.filter(e => e.date <= today));
  return {
    from, to: today,
    days: week.map(({ date, mood, energy }) => ({ date, mood, energy })),
    status: trend.status,
    reasons: trend.status === 'not-enough-data' ? [] : trend.reasons.slice(0, MAX_REASONS).map(firstPerson),
    notes: includeNotes
      ? week.filter(e => e.note?.trim()).slice(-MAX_NOTES).map(e => ({ date: e.date, text: e.note!.trim().slice(0, MAX_NOTE_CHARS) }))
      : [],
  };
}

export const STATUS_TEXT: Record<TrendStatus, string> = {
  'not-enough-data': 'Still learning what is usual for me',
  steady: 'About my usual',
  lower: 'A bit lower than my usual',
  'much-lower': 'Noticeably lower than my usual',
};

const utcLabel = (date: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, { ...opts, timeZone: 'UTC' });
export const weekday = (date: string) => utcLabel(date, { weekday: 'short' });
export const dateRange = (w: WeekSummary) => `${utcLabel(w.from, { day: 'numeric', month: 'short' })} to ${utcLabel(w.to, { day: 'numeric', month: 'short' })}`;

/** Plain text for sending before a call (WhatsApp, email, a booking form). */
export function weekAsText(w: WeekSummary): string {
  const byDate = new Map(w.days.map(d => [d.date, d]));
  const row = (pick: (d: WeekDay) => number) => weekDates(w).map(date => `${weekday(date)} ${byDate.has(date) ? pick(byDate.get(date)!) : '-'}`).join(' · ');
  return [
    `My week on Mirrorpet (${dateRange(w)})`,
    `Check-ins: ${w.days.length} of ${DAYS} days`,
    `Mood (1-5): ${row(d => d.mood)}`,
    `Energy (1-5): ${row(d => d.energy)}`,
    `Compared with my own usual: ${STATUS_TEXT[w.status]}`,
    ...w.reasons.map(r => `- ${r}`),
    ...(w.notes.length ? ['My notes:', ...w.notes.map(n => `- ${weekday(n.date)}: "${n.text}"`)] : []),
    'This is a self check-in, not a diagnosis.',
  ].join('\n');
}

// ---- validation for summaries arriving over a call (never trust the other side) -------------------

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const isDate = (v: unknown): v is string => typeof v === 'string' && ISO_DATE.test(v);
const isScore = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 5;

export function readWeekSummary(v: unknown): WeekSummary | undefined {
  if (!isObj(v) || !isDate(v.from) || !isDate(v.to) || !STATUSES.includes(v.status as TrendStatus)) return;
  if (!Array.isArray(v.days) || !Array.isArray(v.reasons) || !Array.isArray(v.notes)) return;
  if (v.days.length > DAYS || v.reasons.length > MAX_REASONS || v.notes.length > MAX_NOTES) return;

  const days = v.days.map(d => (isObj(d) && isDate(d.date) && isScore(d.mood) && isScore(d.energy) ? { date: d.date, mood: d.mood, energy: d.energy } : null));
  const notes = v.notes.map(n => (isObj(n) && isDate(n.date) && typeof n.text === 'string' ? { date: n.date, text: n.text.slice(0, MAX_NOTE_CHARS) } : null));
  if (days.includes(null) || notes.includes(null) || !v.reasons.every(r => typeof r === 'string')) return;

  return {
    from: v.from, to: v.to, status: v.status as TrendStatus,
    days: days as WeekDay[], notes: notes as WeekNote[],
    reasons: (v.reasons as string[]).map(r => r.slice(0, MAX_REASON_CHARS)),
  };
}
