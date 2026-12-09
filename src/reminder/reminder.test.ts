import { describe, expect, it } from 'vitest';
import { DEFAULT_REMINDER, calendarInvite, checkinUrl, isDue, localDay, opensCheckIn, sanitizeReminder, type Reminder } from './reminder';

const at = (hh: number, mm: number, day = 9) => new Date(2026, 11, day, hh, mm); // local time, 9 Dec 2026
const on: Reminder = { on: true, time: '20:00' };

describe('isDue', () => {
  it('fires at the chosen time', () => expect(isDue(on, at(20, 0), false)).toBe(true));
  it('and any time later that evening (e.g. the laptop was asleep)', () => expect(isDue(on, at(23, 59), false)).toBe(true));
  it('not before the time', () => expect(isDue(on, at(19, 59), false)).toBe(false));
  it('not if you already checked in today', () => expect(isDue(on, at(21, 0), true)).toBe(false));
  it('not when switched off', () => expect(isDue({ ...on, on: false }, at(21, 0), false)).toBe(false));
  it('at most once a day', () => expect(isDue({ ...on, last: '2026-12-09' }, at(21, 0), false)).toBe(false));
  it('again the next day', () => expect(isDue({ ...on, last: '2026-12-09' }, at(20, 0, 10), false)).toBe(true));
  it('not just after midnight for yesterday\'s time', () => expect(isDue({ ...on, last: '2026-12-09' }, at(0, 30, 10), false)).toBe(false));
  it('a morning reminder works too', () => expect(isDue({ on: true, time: '07:30' }, at(7, 30), false)).toBe(true));
});

describe('sanitizeReminder', () => {
  it('keeps a good value', () => expect(sanitizeReminder({ on: true, time: '07:05', last: '2026-12-09' })).toEqual({ on: true, time: '07:05', last: '2026-12-09' }));
  it.each([null, 'yes', 42, []])('falls back to off at 8 pm for %j', v => expect(sanitizeReminder(v)).toEqual(DEFAULT_REMINDER));
  it('repairs a bad time and drops a bad day', () => expect(sanitizeReminder({ on: true, time: '25:00', last: 'today' })).toEqual({ on: true, time: '20:00' }));
  it('only "true" turns it on', () => expect(sanitizeReminder({ on: 'true', time: '20:00' }).on).toBe(false));
});

describe('calendarInvite', () => {
  const ics = calendarInvite('07:30', 'https://mirrorpet.example/?checkin', at(10, 0));
  const lines = ics.split('\r\n');

  it('is a valid calendar file with CRLF line endings', () => {
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('END:VCALENDAR');
    expect(ics).not.toMatch(/[^\r]\n/);
  });
  it('repeats every day at the chosen local time, with an alert', () => {
    expect(lines).toContain('DTSTART:20261209T073000');
    expect(lines).toContain('RRULE:FREQ=DAILY');
    expect(lines).toContain('BEGIN:VALARM');
  });
  it('escapes commas in text', () => expect(ics).toContain('How are you\\, really?'));
  it('links back to the check-in', () => expect(lines).toContain('URL:https://mirrorpet.example/?checkin'));
  it('carries nothing about the user', () => expect(ics).not.toMatch(/mood|note|energy/i));
});

describe('opening the check-in from a link', () => {
  it('round-trips', () => expect(opensCheckIn(new URL(checkinUrl('https://x.test/')).search)).toBe(true));
  it('ignores other links', () => expect(opensCheckIn('?classic')).toBe(false));
});

it('localDay uses the local calendar, not UTC', () => expect(localDay(at(0, 30, 10))).toBe('2026-12-10'));
