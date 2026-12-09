// P5 add-on: daily check-in reminder. Pure logic (no DOM), so it's easy to test.
// Two ways to be reminded, both on this device only:
//  - a notification at your time, on days you haven't checked in (browsers can only do this while the app is open)
//  - a repeating calendar event you download once (works even when the app is closed)

export interface Reminder {
  on: boolean;     // notifications on
  time: string;    // 'HH:MM', local time
  last?: string;   // local day (YYYY-MM-DD) we last reminded, so it's at most once a day
}

export const DEFAULT_REMINDER: Reminder = { on: false, time: '20:00' };

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Never trust what's in storage: fall back to the default for anything malformed. */
export function sanitizeReminder(v: unknown): Reminder {
  if (!v || typeof v !== 'object') return DEFAULT_REMINDER;
  const r = v as Record<string, unknown>;
  return {
    on: r.on === true,
    time: typeof r.time === 'string' && TIME.test(r.time) ? r.time : DEFAULT_REMINDER.time,
    ...(typeof r.last === 'string' && DAY.test(r.last) ? { last: r.last } : {}),
  };
}

const pad = (n: number) => String(n).padStart(2, '0');
/** The user's own calendar day (the reminder time is local, so "once a day" is too). */
export const localDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const minuteOfDay = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** Remind once a day, after the chosen time, and only if there's no check-in yet today. */
export function isDue(r: Reminder, now: Date, checkedInToday: boolean): boolean {
  return r.on && !checkedInToday && r.last !== localDay(now) && now.getHours() * 60 + now.getMinutes() >= minuteOfDay(r.time);
}

/** "8:00 pm" in the user's own format. */
export function timeLabel(time: string): string {
  const m = minuteOfDay(time);
  return new Date(2000, 0, 1, Math.floor(m / 60), m % 60).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

// ---- calendar file (RFC 5545) -------------------------------------------------------------------

const icsText = (s: string) => s.replace(/[\\;,]/g, m => `\\${m}`).replace(/\r?\n/g, '\\n');
const icsStamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/**
 * A daily repeating event at `time`, in whatever time zone the calendar is in (floating time),
 * with an alert at the start. It holds only the time and a link: nothing about the user.
 */
export function calendarInvite(time: string, appUrl: string, now = new Date()): string {
  const start = `${localDay(now).replace(/-/g, '')}T${time.replace(':', '')}00`;
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mirrorpet//Daily check-in//EN', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    'UID:mirrorpet-daily-checkin',
    `DTSTAMP:${icsStamp(now)}`,
    `DTSTART:${start}`,
    'DURATION:PT5M',
    'RRULE:FREQ=DAILY',
    `SUMMARY:${icsText('Mirrorpet check-in (30 seconds)')}`,
    `DESCRIPTION:${icsText(`How are you, really? Open Mirrorpet: ${appUrl}`)}`,
    `URL:${appUrl}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText('Mirrorpet check-in')}`, 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}

// ---- opening straight to the check-in ----------------------------------------------------------

/** Links from the notification and the calendar end in ?checkin, which opens the check-in screen. */
export const CHECKIN_PARAM = 'checkin';
export const checkinUrl = (base: string) => `${base}?${CHECKIN_PARAM}`;
export const opensCheckIn = (search: string) => new URLSearchParams(search).has(CHECKIN_PARAM);
