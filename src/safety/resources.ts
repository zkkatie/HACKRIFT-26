// P5: who to reach out to (Singapore pilot). Numbers checked Dec 2026 on MOH / MOE / SOS-linked pages.
// TODO(P5): confirm cost + typical wait for each before the pitch; add per-country packs for "global".

export interface Resource {
  id: string;
  name: string;
  who: string;          // who you'll talk to
  how: string;          // how to reach
  hours: string;
  cost: string;
  wait: string;
  crisis?: boolean;     // show first in a crisis
  href?: string;
}

export const EMERGENCY = { label: 'Immediate danger', how: 'Call 995 (ambulance) or 999 (police)' };

export const SG_RESOURCES: Resource[] = [
  { id: 'friend', name: 'A friend', who: 'Someone you trust', how: 'Join a call as your pet', hours: 'Whenever', cost: 'Free', wait: 'Depends on them' },
  { id: 'counsellor', name: 'School / uni counsellor', who: 'Trained counsellor', how: 'Book via your campus wellness centre', hours: 'Office hours', cost: 'Usually free for students', wait: 'TODO verify' },
  { id: 'mindline', name: 'national mindline 1771', who: 'Mental health counsellors', how: 'Call 1771 · WhatsApp 6669 1771 · mindline.sg', hours: '24/7', cost: 'TODO verify (not toll-free)', wait: 'TODO verify', href: 'tel:1771' },
  { id: 'sos', name: 'Samaritans of Singapore (SOS)', who: 'Trained volunteers', how: 'Call 1767 · WhatsApp 9151 1767', hours: '24/7', cost: 'TODO verify', wait: 'TODO verify', crisis: true, href: 'tel:1767' },
];
