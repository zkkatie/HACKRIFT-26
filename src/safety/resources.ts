// P5: who to reach out to, as per-country packs. Singapore is the pilot; adding a country is adding a pack.
// SG facts checked Dec 2026 against the `source` page on each entry. Wait times are not published by
// any of these services, so `wait` describes how you get through, never a number we can't back up.
import { load } from '../storage';

export type Tier = 'friend' | 'counsellor' | 'helpline';

export interface Contact {
  label: string;
  href: string;          // tel:, https://wa.me/..., or a web page
}

export interface Resource {
  id: string;
  tier: Tier;
  name: string;
  who: string;           // who you'll actually be talking to
  hours: string;
  cost: string;
  wait: string;
  contacts: Contact[];
  petCall?: boolean;     // can happen inside Alter as a pet call
  crisis?: boolean;      // shown first, as big buttons, in a crisis
  source?: string;       // where cost / hours were checked
}

export type Region = 'SG' | 'US' | 'GB' | 'INTL';

export interface ResourcePack {
  region: Region;
  name: string;
  emergency: Contact;
  resources: Resource[];
}

const trustedPerson: Resource = {
  id: 'friend', tier: 'friend', name: 'Someone you trust',
  who: 'A friend, family member or mentor', hours: 'Whenever they are free', cost: 'Free',
  wait: 'Send them a room code', contacts: [], petCall: true,
};

const campusCounsellor: Resource = {
  id: 'campus', tier: 'counsellor', name: 'School or uni counsellor',
  who: 'A trained counsellor on your campus', hours: 'Office hours', cost: 'Usually free for students',
  wait: 'Appointment; can be days to weeks, so book early', contacts: [], petCall: true,
};

export const PACKS: Record<Region, ResourcePack> = {
  SG: {
    region: 'SG', name: 'Singapore',
    emergency: { label: 'Emergency: call 995', href: 'tel:995' },
    resources: [
      trustedPerson,
      campusCounsellor,
      {
        id: 'chat', tier: 'counsellor', name: 'CHAT (IMH youth mental health check)',
        who: 'Mental health professionals, for ages 16–30 living in Singapore', hours: 'By appointment',
        cost: 'Free, and not added to your medical records', wait: 'Book online, call or walk in at *SCAPE',
        contacts: [{ label: 'Book a check', href: 'https://www.nhghealth.com.sg/imh/chat/get-help/mental-health-assessment' }],
        source: 'https://www.nhghealth.com.sg/imh/chat/get-help/mental-health-assessment',
      },
      {
        id: 'sos', tier: 'helpline', name: 'Samaritans of Singapore (SOS)',
        who: 'Trained crisis volunteers and staff; you can stay anonymous', hours: '24/7 (call, WhatsApp)',
        cost: 'No charge from SOS; normal call rates', wait: 'Straight away, 24/7',
        contacts: [
          { label: 'Call 1767', href: 'tel:1767' },
          { label: 'WhatsApp 9151 1767', href: 'https://wa.me/6591511767' },
        ],
        crisis: true,
        source: 'https://www.sos.org.sg/contact-us/',
      },
      {
        id: 'mindline', tier: 'helpline', name: 'national mindline 1771',
        who: 'Mental health counsellors, for any worry, big or small', hours: '24/7 (call, WhatsApp, webchat)',
        cost: 'Normal call rates (not toll-free); WhatsApp and webchat use data', wait: 'Straight away, 24/7; may queue when busy',
        contacts: [
          { label: 'Call 1771', href: 'tel:1771' },
          { label: 'WhatsApp 6669 1771', href: 'https://wa.me/6566691771' },
          { label: 'Webchat', href: 'https://www.mindline.sg' },
        ],
        crisis: true,
        source: 'https://www.moh.gov.sg/newsroom/national-mindline-1771-to-provide--round-the-clock-support-for-mental-health/',
      },
    ],
  },
  US: {
    region: 'US', name: 'United States',
    emergency: { label: 'Emergency: call 911', href: 'tel:911' },
    resources: [
      trustedPerson,
      campusCounsellor,
      {
        id: '988', tier: 'helpline', name: '988 Suicide & Crisis Lifeline',
        who: 'Trained crisis counsellors', hours: '24/7 (call, text, chat)', cost: 'Free', wait: 'Straight away, 24/7',
        contacts: [{ label: 'Call or text 988', href: 'tel:988' }, { label: 'Chat', href: 'https://988lifeline.org/chat/' }],
        crisis: true, source: 'https://988lifeline.org/',
      },
    ],
  },
  GB: {
    region: 'GB', name: 'United Kingdom',
    emergency: { label: 'Emergency: call 999', href: 'tel:999' },
    resources: [
      trustedPerson,
      campusCounsellor,
      {
        id: 'samaritans', tier: 'helpline', name: 'Samaritans',
        who: 'Trained volunteers', hours: '24/7', cost: 'Free', wait: 'Straight away, 24/7',
        contacts: [{ label: 'Call 116 123', href: 'tel:116123' }],
        crisis: true, source: 'https://www.samaritans.org/how-we-can-help/contact-samaritan/',
      },
    ],
  },
  INTL: {
    region: 'INTL', name: 'Somewhere else',
    emergency: { label: 'Emergency: call your local number (112 works on most mobiles)', href: 'tel:112' },
    resources: [
      trustedPerson,
      campusCounsellor,
      {
        id: 'findahelpline', tier: 'helpline', name: 'Find A Helpline',
        who: 'Directory of verified helplines in your country', hours: 'Depends on the line', cost: 'Free directory',
        wait: 'Pick a line that is open now', contacts: [{ label: 'Find a line', href: 'https://findahelpline.com' }],
        crisis: true, source: 'https://findahelpline.com',
      },
    ],
  },
};

const TIMEZONE_REGION: [RegExp, Region][] = [
  [/^Asia\/Singapore$/, 'SG'],
  [/^Europe\/London$/, 'GB'],
  [/^America\/(New_York|Chicago|Denver|Phoenix|Los_Angeles|Anchorage)$|^Pacific\/Honolulu$/, 'US'],
];

/** Best guess from the device's time zone (locale is unreliable: SG laptops are often en-US). */
export function detectRegion(): Region {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  return TIMEZONE_REGION.find(([re]) => re.test(tz))?.[1] ?? 'INTL';
}

/** The country the person picked (on the welcome screen or in Settings), else the best guess. */
export function myRegion(): Region {
  const r = load<string>('region', '');
  return Object.hasOwn(PACKS, r) ? (r as Region) : detectRegion();
}
