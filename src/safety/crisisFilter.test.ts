import { describe, expect, it } from 'vitest';
import { checkText, guardedLLM } from './crisisFilter';

describe('crisis filter', () => {
  it('flags crisis language', () => expect(checkText('i want to end it all').level).toBe('crisis'));
  it('flags concern', () => expect(checkText('i feel so alone lately').level).toBe('concern'));
  it('passes normal text', () => expect(checkText('exams were ok today').level).toBe('ok'));
  it('never calls the LLM on crisis', async () => {
    let called = false;
    const r = await guardedLLM('i want to kill myself', async () => { called = true; return ''; });
    expect(r.kind).toBe('handoff');
    expect(called).toBe(false);
  });
});
