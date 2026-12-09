// Picks the best card for what someone typed. Deterministic and explainable: no text is generated.
import { LIBRARY, type GuideCard } from './library';

const norm = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
const stem = (w: string) => w.replace(/(ing|ed|es|s)$/, '');

export interface Match { card: GuideCard; score: number; matched: string[] }

export function retrieve(text: string): Match | null {
  const t = ` ${norm(text)} `;
  const words = new Set(t.trim().split(' ').map(stem));
  let best: Match | null = null;
  for (const card of LIBRARY) {
    let score = 0;
    const matched: string[] = [];
    for (const k of card.keywords) {
      const kn = norm(k);
      if (kn.includes(' ')) { if (t.includes(` ${kn} `)) { score += 2; matched.push(k); } }
      else if (words.has(stem(kn))) { score += 1; matched.push(k); }
    }
    if (score > 0 && (!best || score > best.score)) best = { card, score, matched };
  }
  return best;
}

export const isGreeting = (text: string) => /^(hi|hello|hey|yo|morning|good (morning|afternoon|evening))\b/.test(norm(text));
