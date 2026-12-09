// The pet's speaking voice for the help chat: the device's own text-to-speech (nothing is sent anywhere),
// using a gentle female voice when the device has one, a little slower and softer than default.
const PREFERRED = [
  // Common gentle female voices on Windows, macOS/iOS, Android/Chrome and Edge, best first.
  'Microsoft Jenny', 'Microsoft Aria', 'Microsoft Libby', 'Microsoft Sonia', 'Microsoft Zira', 'Microsoft Natasha',
  'Samantha', 'Karen', 'Moira', 'Tessa', 'Serena', 'Kate', 'Google UK English Female', 'Google US English',
];
const FEMALE_HINT = /female|woman|jenny|aria|libby|sonia|zira|natasha|samantha|karen|moira|tessa|serena|kate|susan|hazel|catherine|victoria|fiona/i;

let chosen: SpeechSynthesisVoice | null | undefined;

export function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const en = voices.filter(v => /^en(-|_|$)/i.test(v.lang));
  for (const name of PREFERRED) {
    const v = en.find(x => x.name.includes(name));
    if (v) return v;
  }
  return en.find(v => FEMALE_HINT.test(v.name)) ?? en.find(v => /en-(SG|GB|AU)/i.test(v.lang)) ?? en[0] ?? null;
}

function voice(): SpeechSynthesisVoice | null {
  if (chosen !== undefined) return chosen;
  const list = speechSynthesis.getVoices();
  if (!list.length) return null; // not loaded yet; try again next time
  return (chosen = pickVoice(list));
}

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Say it gently. Stops whatever was being said. */
export function speak(text: string) {
  if (!canSpeak()) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[“”"]/g, ''));
    const v = voice();
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
    u.rate = 0.92; u.pitch = 1.08; u.volume = 0.95;
    speechSynthesis.speak(u);
  } catch { /* speech not available */ }
}

export function stopSpeaking() { try { if (canSpeak()) speechSynthesis.cancel(); } catch { /* none */ } }

// Voices load asynchronously in Chrome; refresh the choice when they arrive.
if (canSpeak()) { try { speechSynthesis.addEventListener?.('voiceschanged', () => { chosen = undefined; }); } catch { /* old browsers */ } }
