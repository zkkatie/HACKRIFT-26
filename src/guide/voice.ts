import { useSyncExternalStore } from 'react';

// The pet's speaking voice for the help chat: the device's own text-to-speech (nothing is sent anywhere),
// using a gentle female voice when the device has one, a little slower and softer than default.
const PREFERRED = [
  // Common gentle female voices on Windows, macOS/iOS, Android/Chrome and Edge, best first.
  'Microsoft Jenny', 'Microsoft Aria', 'Microsoft Libby', 'Microsoft Sonia', 'Microsoft Zira', 'Microsoft Natasha',
  'Samantha', 'Karen', 'Moira', 'Tessa', 'Serena', 'Kate', 'Google UK English Female', 'Google US English',
];
// Gentle male voices, for pets set to a male voice in the avatar studio.
const PREFERRED_MALE = ['Microsoft Guy', 'Microsoft Andrew', 'Microsoft Brian', 'Microsoft Ryan', 'Microsoft Christopher', 'Microsoft Eric', 'Microsoft David', 'Microsoft Mark',
  'Daniel', 'Alex', 'Tom', 'Aaron', 'Google UK English Male'];
const MALE_HINT = /\bmale\b|guy|andrew|brian|ryan|christopher|eric|david|mark|daniel|alex|tom|aaron|james|george|wayne|yunxi|yunyang|yunjian|kangkang|wanlung|danny|osman|anbu|valluvar/i;
const FEMALE_HINT = /female|woman|jenny|aria|libby|sonia|zira|natasha|samantha|karen|moira|tessa|serena|kate|susan|hazel|catherine|victoria|fiona/i;

// Gentle female voices for the other languages and dialects. Singapore voices first where the device has them.
const OTHER: Record<string, { tag: RegExp; names: RegExp; fallback: string; prefer?: RegExp }> = {
  'en-SG': { tag: /^en-SG/i, names: /luna|female/i, fallback: 'en-SG' },
  zh: { tag: /^(zh(?!-HK)|cmn)/i, names: /xiaoxiao|xiaoyi|huihui|yaoyao|ting-ting|tingting|mei-jia|meijia|female/i, fallback: 'zh-CN', prefer: /zh-SG/i },
  yue: { tag: /^(zh-HK|yue)/i, names: /hiumaan|hiugaai|sin-ji|sinji|female/i, fallback: 'zh-HK' },
  ms: { tag: /^(ms|id)/i, names: /yasmin|amira|gadis|damayanti|female/i, fallback: 'ms-MY', prefer: /ms-MY/i },
  ta: { tag: /^ta/i, names: /venba|pallavi|kani|saranya|vani|female/i, fallback: 'ta-IN', prefer: /ta-SG/i },
};
export type Gender = 'female' | 'male';
const isMale = (v: SpeechSynthesisVoice) => MALE_HINT.test(v.name) && !/female/i.test(v.name);

/** Spoken voices people can choose, by chat language: dialects and local accents included. */
export const VOICES: Record<string, { id: string; label: string }[]> = {
  en: [{ id: 'en', label: 'Standard English' }, { id: 'en-SG', label: 'Singapore English' }],
  zh: [{ id: 'zh', label: '华语 Mandarin' }, { id: 'yue', label: '粤语 Cantonese' }],
  ms: [{ id: 'ms', label: 'Bahasa Melayu' }],
  ta: [{ id: 'ta', label: 'தமிழ்' }],
};
/** Written Cantonese words: someone typing these probably wants to hear Cantonese back. */
export const looksCantonese = (t: string) => /[冇唔嘅係咗啲瞓攰嬲佢哋喺咁乜嘢點解]/.test(t);
const chosen = new Map<string, SpeechSynthesisVoice | null>();

export function pickVoice(voices: SpeechSynthesisVoice[], lang = 'en', gender: Gender = 'female'): SpeechSynthesisVoice | null {
  const o = OTHER[lang];
  if (gender === 'male') {
    const tag = o?.tag ?? /^en(-|_|$)/i;
    const mine = voices.filter(v => tag.test(v.lang)), local = o?.prefer ? mine.filter(v => o.prefer!.test(v.lang)) : [];
    if (!o) for (const name of PREFERRED_MALE) { const v = mine.find(x => x.name.includes(name)); if (v) return v; }
    return local.find(isMale) ?? mine.find(isMale) ?? (lang === 'en-SG' ? pickVoice(voices, 'en', 'male') : null) ?? pickVoice(voices, lang, 'female');
  }
  if (o) {
    const mine = voices.filter(v => o.tag.test(v.lang));
    const local = o.prefer ? mine.filter(v => o.prefer!.test(v.lang)) : [];
    return local.find(v => o.names.test(v.name)) ?? mine.find(v => o.names.test(v.name)) ?? local[0] ?? mine[0] ?? (lang === 'en-SG' ? pickVoice(voices) : null);
  }
  const en = voices.filter(v => /^en(-|_|$)/i.test(v.lang));
  for (const name of PREFERRED) {
    const v = en.find(x => x.name.includes(name));
    if (v) return v;
  }
  return en.find(v => FEMALE_HINT.test(v.name)) ?? en.find(v => /en-(SG|GB|AU)/i.test(v.lang)) ?? en[0] ?? null;
}

function voice(lang: string, gender: Gender): SpeechSynthesisVoice | null {
  const key = `${lang}/${gender}`;
  if (chosen.has(key)) return chosen.get(key)!;
  const list = speechSynthesis.getVoices();
  if (!list.length) return null; // not loaded yet; try again next time
  const v = pickVoice(list, lang, gender);
  chosen.set(key, v);
  return v;
}

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Whether this device has a voice for that language or dialect (else the browser guesses). */
export function hasVoice(lang: string) {
  if (!canSpeak()) return false;
  const list = speechSynthesis.getVoices();
  if (!list.length) return true; // not loaded yet; don't warn
  const o = OTHER[lang];
  return o ? list.some(v => o.tag.test(v.lang)) : list.some(v => /^en/i.test(v.lang));
}

// Is the pet talking right now? (so the page can show a Stop button)
let talking = false, turn = 0;
const subs = new Set<() => void>();
const setTalking = (v: boolean) => { if (talking !== v) { talking = v; subs.forEach(f => f()); } };
export const useSpeaking = () => useSyncExternalStore(cb => { subs.add(cb); return () => { subs.delete(cb); }; }, () => talking, () => false);

/** Say it gently. Stops whatever was being said. */
export function speak(text: string, lang = 'en', gender: Gender = 'female') {
  if (!canSpeak()) return;
  try {
    speechSynthesis.cancel();
    const mine = ++turn;
    const u = new SpeechSynthesisUtterance(text.replace(/[“”"]/g, ''));
    const v = voice(lang, gender);
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = OTHER[lang]?.fallback ?? 'en-GB';
    // Gentle and a little slow; a male voice a touch deeper, but never if the device fell back to a female one.
    u.rate = 0.92; u.pitch = gender === 'male' ? (v && isMale(v) ? 0.96 : 0.8) : 1.08; u.volume = 0.95;
    const done = () => { if (mine === turn) setTalking(false); };
    u.onend = done; u.onerror = done;
    setTalking(true);
    speechSynthesis.speak(u);
  } catch { setTalking(false); }
}

/** Stop talking now. */
export function stopSpeaking() { turn++; setTalking(false); try { if (canSpeak()) speechSynthesis.cancel(); } catch { /* none */ } }

// Voices load asynchronously in Chrome; refresh the choice when they arrive.
if (canSpeak()) { try { speechSynthesis.addEventListener?.('voiceschanged', () => { chosen.clear(); }); } catch { /* old browsers */ } }
