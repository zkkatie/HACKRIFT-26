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
