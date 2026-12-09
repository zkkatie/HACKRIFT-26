import { describe, expect, it } from 'vitest';
import { computeTrend } from './baseline';
import { mockHistory } from './mockHistory';

describe('computeTrend', () => {
  it('needs a baseline first', () => {
    expect(computeTrend(mockHistory(4)).status).toBe('not-enough-data');
  });
  it('flags the demo dip with reasons', () => {
    const r = computeTrend(mockHistory(14));
    expect(['lower', 'much-lower']).toContain(r.status);
    expect(r.reasons.length).toBeGreaterThan(0);
  });
  it('steady history stays steady', () => {
    const steady = mockHistory(14).map(e => ({ ...e, mood: 4, energy: 4, smileAvg: 0.4, lookAwayRatio: 0.1 }));
    expect(computeTrend(steady).status).toBe('steady');
  });
});

import { usualRange, computeTrend as trend2 } from './baseline';
describe('usualRange and learning message', () => {
  it('has no range until there is a baseline', () => {
    expect(usualRange([])).toBeNull();
    expect(trend2([]).reasons[0]).toMatch(/After 8 days/);
  });
  it('gives a sensible band for the demo history', () => {
    const r = usualRange(mockHistory())!;
    expect(r.lo).toBeLessThan(r.mean);
    expect(r.hi).toBeGreaterThan(r.mean);
  });
});
