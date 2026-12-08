// P5: rule-based crisis filter. Runs BEFORE any LLM call. Deterministic, auditable, no network.
// TODO(P5): expand phrase lists (incl. Singlish / Malay / Chinese), add negation handling, test hard.
import type { SafetyResult } from '../contracts';

const CRISIS: RegExp[] = [
  /\b(kill|hurt|harm)\s+(myself|me)\b/i,
  /\bsuicid(e|al)\b/i,
  /\bend\s+(it\s+all|my\s+life)\b/i,
  /\b(want|wanna|going)\s+to\s+die\b/i,
  /\bno\s+reason\s+to\s+live\b/i,
  /\bbetter\s+off\s+(dead|without\s+me)\b/i,
];

const CONCERN: RegExp[] = [
  /\b(hopeless|worthless|empty|alone|lonely)\b/i,
  /\bno\s*one\s+(cares|understands)\b/i,
  /\bcan'?t\s+(cope|go\s+on|take\s+it)\b/i,
];

export function checkText(text: string): SafetyResult {
  const crisis = CRISIS.filter(r => r.test(text)).map(r => r.source);
  if (crisis.length) return { level: 'crisis', matched: crisis };
  const concern = CONCERN.filter(r => r.test(text)).map(r => r.source);
  return { level: concern.length ? 'concern' : 'ok', matched: concern };
}

export type Guarded = { kind: 'handoff'; safety: SafetyResult } | { kind: 'reply'; text: string; safety: SafetyResult };

/** The ONLY way the app should call an LLM. Crisis -> never reaches the model, user gets human help. */
export async function guardedLLM(userText: string, llm: (t: string) => Promise<string>): Promise<Guarded> {
  const safety = checkText(userText);
  if (safety.level === 'crisis') return { kind: 'handoff', safety };
  return { kind: 'reply', text: await llm(userText), safety };
}
