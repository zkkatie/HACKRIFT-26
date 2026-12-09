// P5 add-on: the guide's languages. Singapore's four official languages; Singlish and dialect phrases
// (Hokkien, Cantonese) are understood too, and answered in the chosen language.
import { useSyncExternalStore } from 'react';
import { load, save } from '../storage';

export type Lang = 'en' | 'zh' | 'ms' | 'ta';

/** Each language named in itself, so people can find their own. */
export const LANGS: Record<Lang, string> = { en: 'English', zh: '中文', ms: 'Melayu', ta: 'தமிழ்' };

const KEY = 'language', EVENT = 'mirrorpet:language';

export const sanitizeLang = (v: unknown): Lang | null => (typeof v === 'string' && Object.hasOwn(LANGS, v) ? (v as Lang) : null);

/** First match from the device's languages (e.g. zh-SG -> zh), else English. */
export function languageFromLocales(locales: readonly string[]): Lang {
  for (const l of locales) { const lang = sanitizeLang(l.toLowerCase().split('-')[0]); if (lang) return lang; }
  return 'en';
}

const getLanguage = (): Lang => sanitizeLang(load<unknown>(KEY, null)) ?? languageFromLocales(typeof navigator === 'undefined' ? [] : navigator.languages ?? []);

export function setLanguage(lang: Lang) {
  save(KEY, lang);
  window.dispatchEvent(new Event(EVENT));
}

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener('storage', cb); };
};
export const useLanguage = () => useSyncExternalStore(subscribe, getLanguage, getLanguage);

// ---- which language did someone write in? ------------------------------------------------------

const HAN = /[㐀-䶿一-鿿豈-﫿]/;
const TAMIL = /[஀-௿]/;
const MALAY = new Set(['saya', 'aku', 'awak', 'anda', 'tak', 'tidak', 'takde', 'tiada', 'nak', 'mahu', 'rasa', 'sangat', 'sedih', 'sunyi',
  'tidur', 'takut', 'risau', 'cemas', 'kawan', 'kerja', 'dengan', 'kerana', 'sebab', 'sudah', 'belum', 'penat', 'letih', 'marah',
  'keseorangan', 'bercakap', 'tekanan', 'stres', 'malam', 'hari', 'boleh', 'macam', 'apa', 'ini', 'itu', 'juga', 'diri', 'sahaja']);
const ENGLISH = new Set(['i', 'im', 'me', 'my', 'the', 'a', 'to', 'and', 'is', 'am', 'are', 'feel', 'feeling', 'so', 'very', 'really',
  'not', 'cant', 'dont', 'can', 'have', 'been', 'it', 'of', 'in', 'too', 'much', 'want', 'need', 'about', 'what', 'how', 'with']);

/**
 * The language a message is written in, or null when it can't tell (a word or two, Singlish, or a dialect
 * written in Latin letters like "wa bo lang"): then the guide keeps the language it was using.
 */
export function detectLanguage(text: string): Lang | null {
  if (HAN.test(text)) return 'zh';
  if (TAMIL.test(text)) return 'ta';
  const words = text.toLowerCase().replace(/[’']/g, '').split(/[^a-z]+/).filter(Boolean);
  const malay = words.filter(w => MALAY.has(w)).length, english = words.filter(w => ENGLISH.has(w)).length;
  if (malay >= 2 && malay > english) return 'ms';
  if (english >= 2 && english > malay) return 'en';
  return null;
}
