// P5 add-on: install the website as an app. Chrome, Edge and Android offer a real install prompt
// (the beforeinstallprompt event), which we keep and show behind our own button. iPhone/iPad Safari
// has no prompt, so there we explain the two taps instead.
import { useSyncExternalStore } from 'react';

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallMode = 'installed' | 'prompt' | 'ios' | 'unsupported';

export function installMode(s: { standalone: boolean; canPrompt: boolean; ios: boolean }): InstallMode {
  return s.standalone ? 'installed' : s.canPrompt ? 'prompt' : s.ios ? 'ios' : 'unsupported';
}

const EVENT = 'mirrorpet:install';
let deferred: InstallPromptEvent | null = null;
let justInstalled = false;
const notify = () => window.dispatchEvent(new Event(EVENT));

// Listen from the moment this module loads: the browser can fire the event before React has drawn anything.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e as InstallPromptEvent; notify(); });
  window.addEventListener('appinstalled', () => { deferred = null; justInstalled = true; notify(); });
}

const standalone = () =>
  justInstalled || matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const getMode = () => installMode({ standalone: standalone(), canPrompt: !!deferred, ios: isIos() });
const subscribe = (cb: () => void) => { window.addEventListener(EVENT, cb); return () => window.removeEventListener(EVENT, cb); };
export const useInstallMode = () => useSyncExternalStore(subscribe, getMode, (): InstallMode => 'unsupported');

/** Shows the browser's own install dialog. A prompt can only be used once, so it's cleared either way. */
export async function promptInstall(): Promise<boolean> {
  const e = deferred;
  if (!e) return false;
  deferred = null;
  notify();
  await e.prompt();
  return (await e.userChoice).outcome === 'accepted';
}
