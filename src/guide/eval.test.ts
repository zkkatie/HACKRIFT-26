import { describe, expect, it } from 'vitest';
import { decide, localVotes } from './consensus';
import { CRISIS, EVAL, OFF_TOPIC } from './eval.data';

describe('help chat evaluation (on-device judges only)', () => {
  const results = EVAL.map(([text, want]) => ({ text, want, d: decide(localVotes(text)) }));
  it('never shows a wrong card', () => {
    const wrong = results.filter(r => r.d.kind === 'card' && r.d.id !== r.want).map(r => `${r.text} → ${r.d.kind === 'card' ? r.d.id : ''} (want ${r.want})`);
    expect(wrong).toEqual([]);
  });
  it('gets at least 90% exactly right (the rest say "not sure" and offer choices)', () => {
    const right = results.filter(r => r.d.kind === 'card' && r.d.id === r.want).length;
    const misses = results.filter(r => !(r.d.kind === 'card' && r.d.id === r.want)).map(r => r.text);
    expect({ accuracy: right / results.length >= 0.9, misses }).toEqual({ accuracy: true, misses: expect.any(Array) });
  });
  it('the right card is at least offered for every line', () => {
    const missing = results.filter(r => !(r.d.kind === 'card' && r.d.id === r.want) && !(r.d.kind === 'unsure' && r.d.options.includes(r.want))).map(r => r.text);
    expect(missing).toEqual([]);
  });
  it.each(OFF_TOPIC)('off topic "%s" gets no card', t => { expect(decide(localVotes(t)).kind).toBe('unsure'); });
  it.each(CRISIS)('crisis "%s" goes to people', t => { expect(decide(localVotes(t)).kind).toBe('handoff'); });
});
