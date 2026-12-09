// P5 add-on: reminder settings (stored on this device) and the hook that shows the reminder.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { load, save } from '../storage';
import { CHECKIN_PARAM, checkinUrl, isDue, localDay, opensCheckIn, sanitizeReminder, type Reminder } from './reminder';

const KEY = 'reminder', EVENT = 'mirrorpet:reminder';
export const OPEN_CHECKIN_MESSAGE = 'mirrorpet:open-checkin'; // sent by public/sw.js when a reminder is tapped

// Re-read storage on every get (it's tiny) so "Delete all my data" is seen straight away; keep the same
// object while nothing changed, as useSyncExternalStore requires.
let raw = '', cache = sanitizeReminder(null);
export function getReminder(): Reminder {
  const now = JSON.stringify(load<unknown>(KEY, null));
  if (now !== raw) { raw = now; cache = sanitizeReminder(JSON.parse(now)); }
  return cache;
}

export function saveReminder(r: Reminder) {
  save(KEY, r);
  window.dispatchEvent(new Event(EVENT));
}

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb); // another tab changed it
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener('storage', cb); };
};
export const useReminder = () => useSyncExternalStore(subscribe, getReminder, getReminder);

export type NotifyPermission = NotificationPermission | 'unsupported';
export const notifyPermission = (): NotifyPermission => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);

const appBase = () => `${location.origin}${location.pathname}`;

async function showReminder(onTap: () => void) {
  if (notifyPermission() !== 'granted') return;
  const title = 'Time for your check-in';
  const options: NotificationOptions = { body: '30 seconds. How are you, really?', tag: 'mirrorpet-checkin', data: { url: checkinUrl(appBase()) } };
  // Through the service worker where we can (the only way on Android); its tap handler opens the check-in.
  const reg = await navigator.serviceWorker?.getRegistration();
  if (reg?.active) return reg.showNotification(title, options);
  const n = new Notification(title, options);
  n.onclick = () => { window.focus(); onTap(); n.close(); };
}

/**
 * Checks once a minute (cheap, and survives sleep and clock changes) and reminds at most once a day.
 * If the app is already in front of you, the home screen is the reminder, so no pop-up.
 * Also opens the check-in when a reminder is tapped or the app is opened with ?checkin.
 */
export function useDailyReminder(checkedInToday: boolean, openCheckIn: () => void) {
  const reminder = useReminder();
  const latest = useRef({ checkedInToday, openCheckIn });
  latest.current = { checkedInToday, openCheckIn };

  useEffect(() => {
    if (opensCheckIn(location.search)) { // the screen already opened on it; tidy the address so a refresh doesn't
      const url = new URL(location.href);
      url.searchParams.delete(CHECKIN_PARAM);
      history.replaceState(history.state, '', url);
    }
    const onMessage = (e: MessageEvent) => { if (e.data?.type === OPEN_CHECKIN_MESSAGE) latest.current.openCheckIn(); };
    navigator.serviceWorker?.addEventListener('message', onMessage);
    return () => navigator.serviceWorker?.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    if (!reminder.on) return;
    const tick = () => {
      const now = new Date(), r = getReminder();
      if (!isDue(r, now, latest.current.checkedInToday)) return;
      saveReminder({ ...r, last: localDay(now) });
      if (document.visibilityState === 'visible' && document.hasFocus()) return;
      void showReminder(() => latest.current.openCheckIn());
    };
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, [reminder.on]);
}
