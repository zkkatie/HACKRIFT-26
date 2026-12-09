// Line icons for the new UI. 24px grid, 1.8 stroke, round caps. currentColor so they follow text colour.
import type { SVGProps } from 'react';

const P = (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props} />
);

export const IconHome = () => <P><path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" /></P>;
export const IconCheckin = () => <P><circle cx="12" cy="12" r="8" /><path d="M8.5 13.5c1 1.4 2.1 2 3.5 2s2.5-.6 3.5-2" /><path d="M9 9.5h.01M15 9.5h.01" strokeWidth="2.6" /></P>;
export const IconCall = () => <P><path d="M5 4h3.5l1.7 4.2-2.1 1.4a11 11 0 0 0 6.3 6.3l1.4-2.1L20 15.5V19a1 1 0 0 1-1.1 1A16 16 0 0 1 4 5.1 1 1 0 0 1 5 4z" /></P>;
export const IconHistory = () => <P><rect x="4" y="5" width="16" height="15" rx="2.5" /><path d="M8 3v4M16 3v4M4 10h16" /><path d="M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01" strokeWidth="2.4" /></P>;
export const IconMe = () => <P><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20c1.2-3.6 4-5.4 7.5-5.4s6.3 1.8 7.5 5.4" /></P>;
export const IconHelp = () => <P><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3.2" /><path d="m6.3 6.3 3.4 3.4M14.3 14.3l3.4 3.4M17.7 6.3l-3.4 3.4M9.7 14.3l-3.4 3.4" /></P>;
export const IconCamera = () => <P><rect x="3.5" y="7" width="12.5" height="10" rx="2.2" /><path d="m16 10.5 4.5-2.5v8L16 13.5" /></P>;
export const IconArrow = () => <P><path d="M8 16 16 8M9.5 8H16v6.5" /></P>;
export const IconBack = () => <P><path d="m14.5 6-6 6 6 6" /></P>;
export const IconPeople = () => <P><circle cx="9" cy="9" r="3.2" /><path d="M3.5 19c.9-3 3-4.6 5.5-4.6S13.6 16 14.5 19" /><circle cx="16.5" cy="9.5" r="2.6" /><path d="M16.5 14.4c2 0 3.5 1.3 4.2 3.8" /></P>;
export const IconBrush = () => <P><path d="M14.5 4.5 19.5 9.5 11 18a3 3 0 0 1-4.2 0l-.8-.8a3 3 0 0 1 0-4.2z" /><path d="M5 20c1.6 0 2.4-.6 2.6-1.8" /></P>;
export const IconMic = () => <P><rect x="9" y="3.5" width="6" height="11" rx="3" /><path d="M6 11.5a6 6 0 0 0 12 0M12 17.5V20.5" /></P>;
export const IconSettings = () => <P><circle cx="12" cy="12" r="3" /><path d="M12 2.8v2.4M12 18.8v2.4M4.2 7.5l2.1 1.2M17.7 15.3l2.1 1.2M4.2 16.5l2.1-1.2M17.7 8.7l2.1-1.2" /><circle cx="12" cy="12" r="6.6" /></P>;
