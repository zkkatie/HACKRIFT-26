// Picks the best card for what someone typed. Deterministic and explainable: no text is generated.
import { LIBRARY, type GuideCard } from './library';
import { MORE_KEYWORDS } from './keywords';

// Letters of any script survive (Chinese, Tamil...), so other languages can match too.
const norm = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const stem = (w: string) => w.replace(/(ing|ed|es|s)$/, '');
// Chinese has no spaces and Tamil adds endings to words, so their keywords match anywhere in the text.
const latin = (k: string) => /^[a-z0-9 ]+$/.test(k);

export interface Match { card: GuideCard; score: number; matched: string[] }

export function retrieve(text: string): Match | null {
  const t = ` ${norm(text)} `;
  const words = new Set(t.trim().split(' ').map(stem));
  let best: Match | null = null;
  for (const card of LIBRARY) {
    let score = 0;
    const matched: string[] = [];
    for (const k of [...card.keywords, ...(MORE_KEYWORDS[card.id] ?? [])]) {
      const kn = norm(k);
      if (!latin(kn)) { if (t.includes(kn)) { score += kn.includes(' ') ? 2 : 1; matched.push(k); } }
      else if (kn.includes(' ')) { if (t.includes(` ${kn} `)) { score += 2; matched.push(k); } }
      else if (words.has(stem(kn))) { score += 1; matched.push(k); }
    }
    if (score > 0 && (!best || score > best.score)) best = { card, score, matched };
  }
  return best;
}

export const isGreeting = (text: string) =>
  /^(?:(?:hi|hello|hey|yo|hai|helo|morning|good (?:morning|afternoon|evening)|selamat (?:pagi|petang|malam))\b|你好|您好|哈喽|வணக்கம்)/.test(norm(text));
