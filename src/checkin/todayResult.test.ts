import { describe, expect, it } from 'vitest';
import { compareToday } from './todayResult';
import { heavyDay, steadyWeeks } from './demoData';

const today = new Date('2026-12-09T10:00:00');
describe('compareToday', () => {
  it('says how many check-ins are left while it is still learning', () => {
    const r = compareToday(steadyWeeks(3, today), heavyDay(today));
    expect(r.kind).toBe('learning');
    if (r.kind === 'learning') expect(r.daysLeft).toBe(2);
  });
  it('flags a heavy day against two steady weeks, with plain-word reasons', () => {
    const r = compareToday(steadyWeeks(14, today), heavyDay(today));
    expect(r.kind).toBe('unusual');
    if (r.kind === 'unusual') {
      expect(r.rows.find(x => x.key === 'smileAvg')).toMatchObject({ tone: 'harder', camera: true });
      expect(r.rows.find(x => x.key === 'headDownRatio')?.text).toMatch(/more than usual/);
      expect(r.drivers.length).toBeGreaterThan(0);
    }
  });
  it('calls an ordinary day typical', () => {
    const weeks = steadyWeeks(15, today), last = weeks.pop()!;
    expect(compareToday(weeks, { ...last, date: '2026-12-09' }).kind).toBe('typical');
  });
});
