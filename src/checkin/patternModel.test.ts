import { describe, expect, it } from 'vitest';
import type { CheckInEntry } from '../contracts';
import { analysePattern, fitModel, scoreDay } from './patternModel';
import { mockHistory } from './mockHistory';

const day = (i: number, over: Partial<CheckInEntry> = {}): CheckInEntry => ({
  date: `2026-12-${String(i).padStart(2, '0')}`, mood: 4, energy: 4, smileAvg: 0.4, lookAwayRatio: 0.1, ...over,
});

describe('personal pattern model', () => {
  it('flags the dip in the demo history and names what changed', () => {
    const p = analysePattern(mockHistory(), 3, 14)!;
    expect(p.learnedFrom).toBe(11);
    expect(p.recentUnusual).toBe(3);
    expect(p.drivers.map(d => d.words)).toContain('smiling less');
    // the steady days before the dip are mostly not flagged
    expect(p.days.slice(0, 11).filter(d => d.unusual).length).toBeLessThanOrEqual(1);
  });

  it('weights a change by how steady that signal usually is for this person', () => {
    // Person A: smile always ~0.40 (steady). Person B: smile all over the place.
    const steady = Array.from({ length: 8 }, (_, i) => day(i + 1, { smileAvg: 0.4 + (i % 2) * 0.01 }));
    const jumpy = Array.from({ length: 8 }, (_, i) => day(i + 1, { smileAvg: [0.1, 0.7, 0.3, 0.6, 0.2, 0.5, 0.15, 0.65][i] }));
    const today = day(20, { smileAvg: 0.25 });
    expect(scoreDay(fitModel(steady), today).score).toBeGreaterThan(scoreDay(fitModel(jumpy), today).score * 2);
  });

  it('ignores changes for the better', () => {
    const m = fitModel(Array.from({ length: 8 }, (_, i) => day(i + 1, { mood: 3 + (i % 2) })));
    expect(scoreDay(m, day(20, { mood: 5, smileAvg: 0.9, lookAwayRatio: 0 })).score).toBe(0);
  });

  it('needs enough days before it says anything', () => {
    expect(analysePattern(mockHistory(6), 3, 14)).toBeNull();
  });
});
