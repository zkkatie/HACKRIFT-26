import { describe, expect, it } from 'vitest';
import { retrieve } from './retrieve';
import { LIBRARY } from './library';

describe('guide retrieval', () => {
  it.each([
    ['I feel so lonely lately', 'lonely'],
    ["I can't sleep at night", 'sleep'],
    ['my heart is racing and I feel panic', 'panic'],
    ['exams are stressing me out', 'exams'],
    ['I want to talk to someone', 'reach-out'],
    ["I'm such a failure", 'be-kind'],
  ])('"%s" → %s', (text, id) => {
    expect(retrieve(text)?.card.id).toBe(id);
  });
  it('says nothing when it has nothing good', () => {
    expect(retrieve('what is the capital of France')).toBeNull();
  });
  it('every card cites a real https source', () => {
    for (const c of LIBRARY) expect(c.source.url).toMatch(/^https:\/\/(www\.)?(nhs\.uk|who\.int|moh\.gov\.sg)\//);
  });
});

import { checkText } from '../safety/crisisFilter';
import { guardedLLM } from '../safety/crisisFilter';
describe('guide safety', () => {
  it('no vetted card trips the crisis filter', () => {
    for (const c of LIBRARY) expect(checkText([c.intro, c.title, ...c.steps].join(' ')).level).not.toBe('crisis');
  });
  it('crisis words hand off to people before retrieval runs', async () => {
    let called = false;
    const g = await guardedLLM('i want to kill myself', async q => { called = true; return retrieve(q)?.card.id ?? ''; });
    expect(g.kind).toBe('handoff');
    expect(called).toBe(false);
  });
});
