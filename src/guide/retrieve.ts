// Two independent on-device matchers that pick a card for what someone typed or said. Deterministic and
// explainable: they only ever return a card id from the library, never text of their own.
import { LIBRARY, type GuideCard } from './library';
import { MORE_KEYWORDS } from './keywords';

// Letters of any script survive (Chinese, Tamil...), so other languages can match too.
const norm = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const stem = (w: string) => w.replace(/iest$|ier$/, 'y').replace(/(ings|ing|ied|ies|ed|es|s)$/, '');
// Chinese has no spaces and Tamil adds endings to words, so their keywords match anywhere in the text.
const latin = (k: string) => /^[a-z0-9 ]+$/.test(k);
const STOP = new Set('i me my im a an the and or but to of in on at for with is am are was be been it its this that so very really just feel feeling dont do does have has had about all some lot get got can cant not no how what why when'.split(' '));
const tokens = (s: string) => norm(s).split(' ').filter(w => w && !STOP.has(w)).map(stem);

export interface Match { card: GuideCard; score: number; matched: string[] }

/** Matcher 1: keyword and phrase hits. */
export function retrieve(text: string): Match | null {
  const t = ` ${norm(text)} `;
  const words = new Set(t.trim().split(' ').map(stem));
  let best: Match | null = null, tie = false;
  for (const card of LIBRARY) {
    let score = 0;
    const matched: string[] = [];
    for (const k of [...card.keywords, ...(MORE_KEYWORDS[card.id] ?? [])]) {
      const kn = norm(k);
      if (!latin(kn)) { if (t.includes(kn)) { score += kn.includes(' ') ? 2 : 1; matched.push(k); } }
      // A phrase counts once per word in it, so the most specific match wins ("too much to do" beats "too much").
      else if (kn.includes(' ')) { if (t.includes(` ${kn} `)) { score += kn.split(' ').length; matched.push(k); } }
      else if (words.has(stem(kn))) { score += 1; matched.push(k); }
    }
    if (score > 0 && (!best || score > best.score)) { best = { card, score, matched }; tie = false; }
    else if (best && score > 0 && score === best.score) tie = true;
  }
  // Two cards equally likely: abstain, and let the other judges decide.
  return tie ? null : best;
}

// Matcher 2: BM25 over each card's title, keywords and example sentences (a classic search-engine ranking).
const DOCS = LIBRARY.map(c => tokens([c.title, ...c.keywords, ...c.examples].join(' ')));
const AVG = DOCS.reduce((a, d) => a + d.length, 0) / DOCS.length;
const DF = new Map<string, number>();
for (const d of DOCS) for (const w of new Set(d)) DF.set(w, (DF.get(w) ?? 0) + 1);
const idf = (w: string) => Math.log(1 + (DOCS.length - (DF.get(w) ?? 0) + 0.5) / ((DF.get(w) ?? 0) + 0.5));

export interface Ranked { id: string; score: number; terms: string[] }
export function rank(text: string): Ranked[] {
  const q = [...new Set(tokens(text))];
  const k1 = 1.2, b = 0.75;
  return LIBRARY.map((c, i) => {
    const d = DOCS[i];
    let s = 0;
    const terms: string[] = [];
    for (const w of q) {
      const f = d.filter(x => x === w).length;
      if (f) { s += idf(w) * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.length / AVG)); terms.push(w); }
    }
    return { id: c.id, score: s, terms };
  }).filter(r => r.score > 0).sort((a, b2) => b2.score - a.score);
}

const SMALL: [RegExp, string][] = [
  [/^(?:(?:hi|hello|hey|yo|hiya|hai|helo|morning|good (?:morning|afternoon|evening)|selamat (?:pagi|petang|malam))\b|你好|您好|哈喽|வணக்கம்)/, 'greeting'],
  [/^(thanks|thank you|thx|ty)\b/, 'thanks'],
  [/^(bye|goodbye|see you|good night)\b/, 'bye'],
  [/\b(who|what) are you\b/, 'about'],
];
/** Small talk that gets a fixed, friendly reply (no advice). */
export function smallTalk(text: string): string | null {
  const t = norm(text);
  for (const [re, k] of SMALL) if (re.test(t)) return k;
  return null;
}
/** Single-word keywords of a card, stemmed (a BM25 hit on one of these is meaningful on its own). */
export const keywordStems = (id: string) => new Set((LIBRARY.find(c => c.id === id)?.keywords ?? []).filter(k => !k.includes(' ')).map(k => stem(norm(k))));
export const isGreeting = (text: string) => smallTalk(text) === 'greeting';
