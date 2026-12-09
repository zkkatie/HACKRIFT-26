// P5 add-on: links that open the app on a given screen. Used by home-screen shortcuts (manifest),
// the daily reminder (notification + calendar link): /?checkin, /?help, /?friends.
export type LaunchAction = 'checkin' | 'help' | 'friends';
const ACTIONS: LaunchAction[] = ['checkin', 'help', 'friends'];

export const launchUrl = (base: string, action: LaunchAction) => `${base}?${action}`;

export const launchAction = (search: string): LaunchAction | null => {
  const params = new URLSearchParams(search);
  return ACTIONS.find(a => params.has(a)) ?? null;
};

/** Once the app has opened on the right screen, tidy the address so a refresh doesn't open it again. */
export function clearLaunchParams() {
  const url = new URL(location.href);
  if (!ACTIONS.some(a => url.searchParams.has(a))) return;
  ACTIONS.forEach(a => url.searchParams.delete(a));
  history.replaceState(history.state, '', url);
}
