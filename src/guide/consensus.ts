// "Safety-first consensus": several independent judges look at what someone said. None of them writes advice.
// Each one only votes for a card id from the checked library (or "none") and says whether it sees a risk.
//   1. Safety override: if the crisis filter OR ANY judge sees a crisis, hand off to people. No vote needed.
//   2. Otherwise the card with the most weighted votes wins, if it has a clear majority.
//   3. No clear majority: say so, and offer the top choices and a person instead of guessing.
import { checkText } from '../safety/crisisFilter';
import type { SafetyLevel } from '../contracts';
import { LIBRARY } from './library';
import { keywordStems, rank, retrieve } from './retrieve';

export type Risk = 'none' | 'concern' | 'crisis';
export interface Vote { judge: string; kind: 'on-device' | 'cloud'; topic: string | null; risk: Risk; weight: number; ms?: number; error?: string }
export type Decision =
  | { kind: 'handoff'; votes: Vote[]; reason: string }
  | { kind: 'card'; id: string; votes: Vote[]; share: number; concern: boolean }
  | { kind: 'unsure'; options: string[]; votes: Vote[]; concern: boolean };

const IDS = new Set(LIBRARY.map(c => c.id));
export const validTopic = (t: unknown): string | null => (typeof t === 'string' && IDS.has(t) ? t : null);
export const validRisk = (r: unknown): Risk => (r === 'crisis' || r === 'concern' ? r : 'none');
const fromSafety = (l: SafetyLevel): Risk => (l === 'crisis' ? 'crisis' : l === 'concern' ? 'concern' : 'none');

/** The on-device judges: always run, need no network. */
export function localVotes(text: string): Vote[] {
  const t0 = performance.now();
  const safety = checkText(text);
  const kw = retrieve(text);
  const bm = rank(text);
  // BM25 votes only when it's clearly ahead of its runner-up.
  // ...and it matched two or more words, or one word that is itself a keyword of that card
  // (so "tell me a joke" doesn't count as "how do I tell someone").
  const solid = bm[0] && (bm[0].terms.length >= 2 || bm[0].terms.some(w => keywordStems(bm[0].id).has(w)));
  const bmTop = bm[0] && solid && (!bm[1] || bm[0].score >= bm[1].score * 1.25) && bm[0].score >= 1.2 ? bm[0].id : null;
  const ms = Math.round(performance.now() - t0);
  return [
    { judge: 'Crisis filter', kind: 'on-device', topic: null, risk: fromSafety(safety.level), weight: 0, ms },
    { judge: 'Keyword matcher', kind: 'on-device', topic: kw?.card.id ?? null, risk: 'none', weight: 1, ms },
    { judge: 'Search ranker (BM25)', kind: 'on-device', topic: bmTop, risk: 'none', weight: 1, ms },
  ];
}

/** Combine all votes. Pure, so it can be tested without any AI. */
export function decide(votes: Vote[]): Decision {
  const crisis = votes.find(v => v.risk === 'crisis');
  if (crisis) return { kind: 'handoff', votes, reason: `${crisis.judge} flagged a possible crisis` };
  const concern = votes.some(v => v.risk === 'concern');
  const tally = new Map<string, number>();
  let total = 0;
  for (const v of votes) {
    if (v.error || v.weight <= 0) continue;
    total += v.weight;
    if (v.topic) tally.set(v.topic, (tally.get(v.topic) ?? 0) + v.weight);
  }
  const ranked = [...tally.entries()].sort((a, b) => b[1] - a[1]);
  if (!ranked.length) return { kind: 'unsure', options: [], votes, concern };
  const [top, w] = ranked[0];
  const share = total ? w / total : 0;
  const runnerUp = ranked[1]?.[1] ?? 0;
  // A clear majority: at least half of all the weight that voted, and ahead of the next card.
  if (share >= 0.5 && w > runnerUp) return { kind: 'card', id: top, votes, share, concern };
  return { kind: 'unsure', options: ranked.slice(0, 3).map(r => r[0]), votes, concern };
}

/** Ask the cloud judges through our own server (keys stay on the server). Resolves to [] if none are set up. */
export async function cloudVotes(text: string, signal?: AbortSignal): Promise<Vote[]> {
  try {
    const r = await fetch('/api/classify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: text.slice(0, 600) }), signal });
    if (!r.ok) return [];
    const j = await r.json();
    return (Array.isArray(j.votes) ? j.votes : []).map((v: Record<string, unknown>) => ({
      judge: String(v.judge ?? 'AI').slice(0, 40), kind: 'cloud' as const,
      topic: validTopic(v.topic), risk: validRisk(v.risk), weight: v.error ? 0 : 1.5,
      ms: typeof v.ms === 'number' ? v.ms : undefined, error: typeof v.error === 'string' ? v.error.slice(0, 80) : undefined,
    }));
  } catch { return []; }
}
