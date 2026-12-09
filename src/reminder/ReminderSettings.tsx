// P5 add-on: the "Daily reminder" group on the Settings screen.
import { useState } from 'react';
import { calendarInvite, checkinUrl, timeLabel, type Reminder } from './reminder';
import { notifyPermission, saveReminder, useReminder } from './reminderStore';

export function ReminderSettings() {
  const r = useReminder();
  const [permission, setPermission] = useState(notifyPermission);
  const update = (patch: Partial<Reminder>) => saveReminder({ ...r, ...patch });
  const blocked = permission === 'denied' || permission === 'unsupported';

  const turnOn = async () => {
    const p = permission === 'default' ? await Notification.requestPermission() : permission;
    setPermission(p);
    update({ on: p === 'granted' });
  };

  const downloadCalendar = () => {
    const ics = calendarInvite(r.time, checkinUrl(`${location.origin}${location.pathname}`));
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    Object.assign(document.createElement('a'), { href: url, download: 'mirrorpet-check-in.ics' }).click();
    URL.revokeObjectURL(url);
  };

  const status =
    permission === 'unsupported' ? "This browser can't show notifications. Use the calendar option below instead."
    : permission === 'denied' ? "Notifications are blocked for this site. Allow them in your browser's site settings, or use the calendar option below."
    : r.on ? `At ${timeLabel(r.time)}, while Mirrorpet is open in a tab or installed as an app.`
    : "A gentle nudge, only on days you haven't checked in.";

  return (
    <section className="set-group" aria-labelledby="reminder-h">
      <h2 id="reminder-h">Daily reminder</h2>
      <div className="set-row">
        <div><strong>Notification</strong><span>{status}</span></div>
        <div className="ui-seg" role="group" aria-label="Reminder notification">
          <button className={`ui-seg-btn ${r.on ? '' : 'on'}`} aria-pressed={!r.on} onClick={() => update({ on: false })}>Off</button>
          <button className={`ui-seg-btn ${r.on ? 'on' : ''}`} aria-pressed={r.on} disabled={blocked} onClick={turnOn}>On</button>
        </div>
      </div>
      <div className="set-row">
        <div><strong>Time</strong><span>Only on days you haven't checked in yet.</span></div>
        <input type="time" aria-label="Reminder time" value={r.time} onChange={e => e.target.value && update({ time: e.target.value })} />
      </div>
      <div className="set-row">
        <div><strong>Add to my calendar</strong><span>Every day at {timeLabel(r.time)}, even when Mirrorpet is closed. The file holds only the time and a link.</span></div>
        <button className="ui-btn" onClick={downloadCalendar}>Download</button>
      </div>
    </section>
  );
}
