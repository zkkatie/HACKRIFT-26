// P5: routing. Turns what we know (today's words + the user's own trend) into who we suggest first.
// Plain rules, no AI: the most cautious signal always wins, and every route can be explained in one line.
import type { SafetyLevel, TrendStatus } from '../contracts';
import { maxLevel } from './crisisFilter';
import type { Resource, Tier } from './resources';

/** Combine the crisis filter's verdict on today's text with the trend against the user's own baseline. */
export function routeLevel(text: SafetyLevel, trend: TrendStatus): SafetyLevel {
  return maxLevel(text, trend === 'much-lower' ? 'concern' : 'ok');
}

/** Lighter needs start with people you know; heavier needs start with trained help. */
const ORDER: Record<SafetyLevel, Tier[]> = {
  ok: ['friend', 'counsellor', 'helpline'],
  concern: ['counsellor', 'helpline', 'friend'],
  crisis: ['helpline', 'counsellor', 'friend'],
};

export const ROUTE_REASON: Record<SafetyLevel, string> = {
  ok: 'Start small: someone you already trust is a great first step.',
  concern: 'It might help to talk it through with someone trained to listen.',
  crisis: "Please talk to someone now. These lines are open 24/7 and they're there for exactly this.",
};

export function rankResources(resources: Resource[], level: SafetyLevel): Resource[] {
  const order = ORDER[level];
  return [...resources].sort((a, b) => order.indexOf(a.tier) - order.indexOf(b.tier));
}
