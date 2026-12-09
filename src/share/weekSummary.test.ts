import { describe, expect, it } from 'vitest';
import type { CheckInEntry } from '../contracts';
import { mockHistory } from '../checkin/mockHistory';
import { readCallMessage } from '../call/messages';
import { buildWeekSummary, firstPerson, readWeekSummary, weekAsText, weekDates, type WeekSummary } from './weekSummary';

const TODAY = '2026-12-09';
const history = () => mockHistory(14, new Date(`${TODAY}T12:00:00Z`)); // 25 Nov .. 8 Dec, dip in the last 3 days
const entry = (date: string, extra: Partial<CheckInEntry> = {}): CheckInEntry =>
  ({ date, mood: 3, energy: 3, smileAvg: 0.3, lookAwayRatio: 0.1, ...extra });

describe('buildWeekSummary', () => {
  it('covers exactly the last 7 days, oldest first', () => {
    const w = buildWeekSummary([...history(), entry('2026-12-10')], { today: TODAY });
    expect([w.from, w.to]).toEqual(['2026-12-03', TODAY]);
    expect(weekDates(w)).toHaveLength(7);
    expect(w.days.map(d => d.date)).toEqual(['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08']);
  });

  it('shares only the date, mood and energy of each day (no face signals)', () => {
    const w = buildWeekSummary(history(), { today: TODAY });
    expect(Object.keys(w.days[0]).sort()).toEqual(['date', 'energy', 'mood']);
  });

  it('carries the trend in the first person', () => {
    const w = buildWeekSummary(history(), { today: TODAY });
    expect(['lower', 'much-lower']).toContain(w.status);
    expect(w.reasons.length).toBeGreaterThan(0);
    expect(w.reasons.join(' ')).not.toMatch(/\byour?\b/i);
  });

  it('shares no reasons while it is still learning', () => {
    const w = buildWeekSummary([entry('2026-12-08')], { today: TODAY });
    expect(w).toMatchObject({ status: 'not-enough-data', reasons: [] });
  });

  it('leaves notes out unless asked, then shares the 3 most recent, trimmed', () => {
    const noted = ['2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'].map((d, i) => entry(d, { note: `  note ${i}  ` }));
    const all = [...noted, entry('2026-12-08', { note: '   ' })];
    expect(buildWeekSummary(all, { today: TODAY }).notes).toEqual([]);
    expect(buildWeekSummary(all, { today: TODAY, includeNotes: true }).notes).toEqual([
      { date: '2026-12-05', text: 'note 1' }, { date: '2026-12-06', text: 'note 2' }, { date: '2026-12-07', text: 'note 3' },
    ]);
  });
});

describe('firstPerson', () => {
  it.each([
    ['Mood has been lower than your usual', 'Mood has been lower than my usual'],
    ['You smiled 20% less than your usual', 'I smiled 20% less than my usual'],
    ['Your head was down more often than your usual', 'My head was down more often than my usual'],
    ['Pretty close to your usual.', 'Pretty close to my usual.'],
  ])('%s', (from, to) => expect(firstPerson(from)).toBe(to));
});

describe('weekAsText', () => {
  it('reads well for someone outside the app, with gaps shown as "-"', () => {
    const text = weekAsText(buildWeekSummary(history(), { today: TODAY }));
    expect(text).toMatch(/^My week on Mirrorpet/);
    expect(text).toMatch(/Check-ins: 6 of 7 days/);
    expect(text).toMatch(/Mood \(1-5\):.* -$/m); // today has no check-in yet
    expect(text).not.toMatch(/My notes/);
    expect(text).toMatch(/not a diagnosis/);
  });
});

describe('readWeekSummary (data from the other side of a call)', () => {
  const good = buildWeekSummary(history(), { today: TODAY, includeNotes: true });

  it('round-trips a real summary', () => expect(readWeekSummary(JSON.parse(JSON.stringify(good)))).toEqual(good));

  it.each<[string, (w: WeekSummary) => unknown]>([
    ['not an object', () => 'week'],
    ['an array', () => []],
    ['a bad date', w => ({ ...w, from: '9 Dec' })],
    ['an unknown status', w => ({ ...w, status: 'terrible' })],
    ['a mood out of range', w => ({ ...w, days: [{ date: TODAY, mood: 6, energy: 3 }] })],
    ['a fractional mood', w => ({ ...w, days: [{ date: TODAY, mood: 2.5, energy: 3 }] })],
    ['too many days', w => ({ ...w, days: Array(8).fill({ date: TODAY, mood: 3, energy: 3 }) })],
    ['a non-text reason', w => ({ ...w, reasons: [{ html: '<b>' }] })],
    ['a missing list', w => ({ ...w, notes: undefined })],
  ])('rejects %s', (_, make) => expect(readWeekSummary(make(good))).toBeUndefined());

  it('trims over-long text instead of trusting it', () => {
    const w = readWeekSummary({ ...good, reasons: ['x'.repeat(5000)], notes: [{ date: TODAY, text: 'y'.repeat(5000) }] });
    expect(w?.reasons[0]).toHaveLength(160);
    expect(w?.notes[0].text).toHaveLength(280);
  });

  it('a worst-case summary still fits in one call message (4 KB)', () => {
    const worst = buildWeekSummary(
      Array.from({ length: 7 }, (_, i) => entry(`2026-12-0${i + 3}`, { note: '長'.repeat(400) })),
      { today: TODAY, includeNotes: true },
    );
    const full = { ...worst, reasons: Array(4).fill('r'.repeat(160)) };
    const message = readCallMessage({ type: 'week', week: full });
    expect(message).toBeDefined();
    expect(JSON.stringify(message).length).toBeLessThan(4096);
  });
});
