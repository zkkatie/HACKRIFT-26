import { afterEach, describe, expect, it, vi } from 'vitest';
import { classify, enabledJudges, TOPICS, _test } from './classify.js';

describe('cloud judges', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('only accepts known topics and risks', () => {
    expect(_test.parse('{"topic":"lonely","risk":"none"}')).toEqual({ topic: 'lonely', risk: 'none' });
    expect(_test.parse('Sure! {"topic":"make-up","risk":"high"}')).toEqual({ topic: null, risk: 'none' });
    expect(_test.parse('{"topic":"none","risk":"crisis"}')).toEqual({ topic: null, risk: 'crisis' });
    expect(() => _test.parse('no json here')).toThrow();
  });
  it('runs only the configured models, and a failure does not break the others', async () => {
    expect(enabledJudges({})).toEqual([]);
    const env = { ANTHROPIC_API_KEY: 'a', GROQ_API_KEY: 'g' };
    expect(enabledJudges(env)).toEqual(['Claude', 'Llama (Groq)']);
    vi.stubGlobal('fetch', vi.fn(async url => {
      if (String(url).includes('anthropic')) return { ok: true, json: async () => ({ content: [{ text: '{"topic":"sleep","risk":"none"}' }] }) };
      return { ok: false, status: 500, json: async () => ({}) };
    }));
    const votes = await classify(env, 'I cannot sleep');
    expect(votes[0]).toMatchObject({ judge: 'Claude', topic: 'sleep', risk: 'none' });
    expect(votes[1]).toMatchObject({ judge: 'Llama (Groq)', topic: null, error: 'HTTP 500' });
  });
  it('the prompt lists every topic', () => {
    for (const id of Object.keys(TOPICS)) expect(_test.SYSTEM).toContain(`- ${id}:`);
  });
});
