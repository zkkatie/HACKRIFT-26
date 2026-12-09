// Friends live on this device. A friend is just a handle like "mei#4821" plus a name you gave them.
import { randomInt } from '../call/callCrypto';
import { useSyncExternalStore } from 'react';
import { load, save } from '../storage';

export interface Profile { name: string; tag: string }
export interface Friend { handle: string; nickname: string; addedAt: number }

export const HANDLE_RE = /^[a-z0-9_]{2,20}#\d{4}$/;
export const handleOf = (p: Profile) => `${p.name}#${p.tag}`;

/** Lower-case letters, digits and _ only, 2 to 20 long. */
export function cleanName(raw: string): string {
  return raw.toLowerCase().normalize('NFKD').replace(/[^a-z0-9_]+/g, '').slice(0, 20);
}

/** Accepts "Mei#4821", " mei # 4821 ", or a share link with ?add=mei%234821. */
export function parseHandle(raw: string): string | null {
  let s = raw.trim();
  try { const u = new URL(s); s = u.searchParams.get('add') ?? s; } catch { /* not a link */ }
  const m = s.replace(/\s+/g, '').match(/^@?([^#]+)#(\d{4})$/);
  if (!m) return null;
  const h = `${cleanName(m[1])}#${m[2]}`;
  return HANDLE_RE.test(h) ? h : null;
}

const randTag = () => String(Math.floor(Math.random() * 10000)).padStart(4, '0');

// ---- tiny external stores -------------------------------------------------------------------
type L = () => void;
const listeners = new Set<L>();
const emit = () => listeners.forEach(l => l());
const sub = (l: L) => { listeners.add(l); return () => listeners.delete(l); };

let profile: Profile | null | undefined;
const getProfile = () => (profile === undefined ? (profile = load<Profile | null>('profile', null)) : profile);
let friends: Friend[] | undefined;
const getFriends = () => (friends ??= load<Friend[]>('friends', []));

export const useProfile = () => useSyncExternalStore(sub, getProfile, getProfile);
export const useFriends = () => useSyncExternalStore(sub, getFriends, getFriends);

export function setProfileName(raw: string): Profile | null {
  const name = cleanName(raw);
  if (name.length < 2) return null;
  const cur = getProfile();
  profile = { name, tag: cur?.tag ?? randTag() };
  save('profile', profile); emit();
  return profile;
}

export type AddResult = 'added' | 'invalid' | 'self' | 'exists';
export function addFriend(raw: string, nickname?: string): AddResult {
  const h = parseHandle(raw);
  if (!h) return 'invalid';
  const me = getProfile();
  if (me && handleOf(me) === h) return 'self';
  if (getFriends().some(f => f.handle === h)) return 'exists';
  friends = [...getFriends(), { handle: h, nickname: (nickname ?? '').trim().slice(0, 24) || h.split('#')[0], addedAt: Date.now() }];
  save('friends', friends); emit();
  return 'added';
}

export function removeFriend(handle: string) {
  friends = getFriends().filter(f => f.handle !== handle);
  save('friends', friends); emit();
}

export function clearFriendsCache() { profile = undefined; friends = undefined; emit(); }

/** A private room name for a friend call: 96 random bits from the secure generator. */
export const friendRoom = () => `f-${[...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('')}`;

const WORDS = ['sunny', 'mochi', 'kopi', 'pandan', 'orchid', 'mango', 'otter', 'merlion', 'durian', 'lantern', 'breeze', 'pebble'];
/** A code people can read out loud, like "mochi-otter-4821-73" (secure random, about 22 bits). */
export const roomCode = () => `${WORDS[randomInt(WORDS.length)]}-${WORDS[randomInt(WORDS.length)]}-${String(randomInt(10000)).padStart(4, '0')}-${String(randomInt(100)).padStart(2, '0')}`;
export const cleanRoom = (raw: string) => raw.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').slice(0, 40);
