// P5: rule-based crisis filter. Runs BEFORE any LLM call. Deterministic, auditable, no network.
//
// Design rule: it fails loud. Negation ("I'm not suicidal") lowers a hit by ONE level, so a negated
// crisis phrase still counts as concern and the user still sees who they can talk to.
import type { SafetyLevel, SafetyResult } from '../contracts';
import { NEGATORS, RULES, ZH_NEGATORS, type Lang, type Rule } from './phrases';

const SEVERITY: Record<SafetyLevel, number> = { ok: 0, concern: 1, crisis: 2 };
const LOWER: Record<Rule['level'], SafetyLevel> = { crisis: 'concern', concern: 'ok' };
const NEGATION_WINDOW = 2; // words looked at before a match

export const maxLevel = (...levels: SafetyLevel[]): SafetyLevel =>
  levels.reduce((a, b) => (SEVERITY[b] > SEVERITY[a] ? b : a), 'ok');

// Global copies for matchAll, built once.
const COMPILED = RULES.map(rule => ({ rule, re: new RegExp(rule.pattern.source, 'g') }));

/** Lower case, straight apostrophes, full-width -> ASCII, no zero-width tricks, single spaces. */
export function normalize(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[​-‍﻿]/g, '')
    .replace(/[‘’ʼ`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function isNegated(text: string, at: number, lang: Lang): boolean {
  const before = text.slice(0, at);
  if (lang === 'zh') return ZH_NEGATORS.test(before.slice(-2));
  const negators = NEGATORS[lang];
  if (!negators) return false;
  // Only look inside the same clause: "not ok, i want to die" is NOT negated.
  const clause = before.split(/[.,;:!?]|\bbut\b/).pop() ?? '';
  return clause.trim().split(' ').slice(-NEGATION_WINDOW).some(w => negators.has(w));
}

export function checkText(text: string): SafetyResult {
  const t = normalize(text);
  const hits: { id: string; level: SafetyLevel }[] = [];

  for (const { rule, re } of COMPILED) {
    const negated = [...t.matchAll(re)].map(m => isNegated(t, m.index, rule.lang));
    if (!negated.length) continue;
    // One un-negated occurrence is enough for the rule to fire at full strength.
    const level = negated.every(Boolean) ? LOWER[rule.level] : rule.level;
    if (level !== 'ok') hits.push({ id: negated.every(Boolean) ? `${rule.id}:negated` : rule.id, level });
  }

  const level = maxLevel(...hits.map(h => h.level));
  return { level, matched: hits.filter(h => h.level === level).map(h => h.id) };
}

export type Guarded =
  | { kind: 'reply'; text: string; safety: SafetyResult }
  | { kind: 'handoff'; from: 'user' | 'model'; safety: SafetyResult };

/**
 * The ONLY way the app should call an LLM.
 * - A crisis in the user's words never reaches the model: the user is handed to humans.
 * - The model can be wrong too, so its reply goes through the same rules. If it raises crisis topics
 *   (even well-meant), we hand off to humans instead of letting AI handle it.
 */
export async function guardedLLM(userText: string, llm: (t: string) => Promise<string>): Promise<Guarded> {
  const safety = checkText(userText);
  if (safety.level === 'crisis') return { kind: 'handoff', from: 'user', safety };

  const text = await llm(userText);
  const replySafety = checkText(text);
  if (replySafety.level === 'crisis') return { kind: 'handoff', from: 'model', safety: replySafety };
  return { kind: 'reply', text, safety };
}
