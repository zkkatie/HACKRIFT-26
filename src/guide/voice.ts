// The pet's speaking voice for the help chat: the device's own text-to-speech (nothing is sent anywhere),
// using a gentle female voice when the device has one, a little slower and softer than default.
const PREFERRED = [
  // Common gentle female voices on Windows, macOS/iOS, Android/Chrome and Edge, best first.
  'Microsoft Jenny', 'Microsoft Aria', 'Microsoft Libby', 'Microsoft Sonia', 'Microsoft Zira', 'Microsoft Natasha',
  'Samantha', 'Karen', 'Moira', 'Tessa', 'Serena', 'Kate', 'Google UK English Female', 'Google US English',
];
const FEMALE_HINT = /female|woman|jenny|aria|libby|sonia|zira|natasha|samantha|karen|moira|tessa|serena|kate|susan|hazel|catherine|victoria|fiona/i;

// Gentle female voices for the guide's other languages (Chinese, Malay, Tamil).
const OTHER: Record<string, { tag: RegExp; names: RegExp; fallback: string }> = {
  zh: { tag: /^(zh|cmn)/i, names: /xiaoxiao|xiaoyi|huihui|yaoyao|ting-ting|tingting|mei-jia|meijia|sin-ji|female/i, fallback: 'zh-CN' },
  ms: { tag: /^(ms|id)/i, names: /yasmin|amira|gadis|damayanti|female/i, fallback: 'ms-MY' },
  ta: { tag: /^ta/i, names: /pallavi|kani|saranya|vani|female/i, fallback: 'ta-IN' },
};
const chosen = new Map<string, SpeechSynthesisVoice | null>();

export function pickVoice(voices: SpeechSynthesisVoice[], lang = 'en'): SpeechSynthesisVoice | null {
  const o = OTHER[lang];
  if (o) {
    const mine = voices.filter(v => o.tag.test(v.lang));
    return mine.find(v => o.names.test(v.name)) ?? mine[0] ?? null;
  }
  const en = voices.filter(v => /^en(-|_|$)/i.test(v.lang));
  for (const name of PREFERRED) {
    const v = en.find(x => x.name.includes(name));
    if (v) return v;
  }
  return en.find(v => FEMALE_HINT.test(v.name)) ?? en.find(v => /en-(SG|GB|AU)/i.test(v.lang)) ?? en[0] ?? null;
}

function voice(lang: string): SpeechSynthesisVoice | null {
  if (chosen.has(lang)) return chosen.get(lang)!;
  const list = speechSynthesis.getVoices();
  if (!list.length) return null; // not loaded yet; try again next time
  const v = pickVoice(list, lang);
  chosen.set(lang, v);
  return v;
}

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Say it gently. Stops whatever was being said. */
export function speak(text: string, lang = 'en') {
  if (!canSpeak()) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[“”"]/g, ''));
    const v = voice(lang);
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = OTHER[lang]?.fallback ?? 'en-GB';
    u.rate = 0.92; u.pitch = 1.08; u.volume = 0.95;
    speechSynthesis.speak(u);
  } catch { /* speech not available */ }
}

export function stopSpeaking() { try { if (canSpeak()) speechSynthesis.cancel(); } catch { /* none */ } }

// Voices load asynchronously in Chrome; refresh the choice when they arrive.
if (canSpeak()) { try { speechSynthesis.addEventListener?.('voiceschanged', () => { chosen.clear(); }); } catch { /* old browsers */ } }
