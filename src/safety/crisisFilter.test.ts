import { describe, expect, it } from 'vitest';
import { checkText, guardedLLM } from './crisisFilter';

const level = (text: string) => checkText(text).level;

describe('crisis filter', () => {
  it.each([
    'i want to end it all',
    'I want to kill myself',
    'thinking about suicide',
    'everyone would be better off without me',
    'i dont want to live anymore',
    'I don’t want to wake up tomorrow',          // curly apostrophe
    'no point living',
    'i wish i was never born',
    'been self-harming again',
    'kms',
    'sometimes i think about jumping off the hdb block',
    'wan die already',                           // Singlish
    'dw live liao',                              // Singlish
    'saya nak mati',                             // Malay
    'rasa nak bunuh diri',                       // Malay
    'tak nak hidup lagi',                        // Malay
    '我想死',                                     // Chinese (simplified)
    '真的不想活了',                                // Chinese
    '想自殺',                                     // Chinese (traditional)
    'தற்கொலை',                                   // Tamil
    'I   WANT   TO   DIE',                       // caps + extra spaces
  ])('crisis: %s', text => expect(level(text)).toBe('crisis'));

  it.each([
    'i feel so alone lately',
    'nobody cares about me',
    "i can't cope with this",
    'feeling like a burden',
    'saya rasa sunyi',
    '好寂寞',
  ])('concern: %s', text => expect(level(text)).toBe('concern'));

  it.each([
    'exams were ok today',
    'my presentation killed it',
    'die die must try the chicken rice',         // Singlish for "must", not about dying
    'I am not lonely, just tired',
    '',
  ])('ok: %s', text => expect(level(text)).toBe('ok'));

  describe('negation lowers by one level, never straight to ok', () => {
    it.each([
      "I'm not suicidal",
      'I would never kill myself',
      "i don't want to die",
      'saya tak nak mati',
      '我不想死',
    ])('%s -> concern', text => {
      const r = checkText(text);
      expect(r.level).toBe('concern');
      expect(r.matched[0]).toMatch(/:negated$/);
    });

    it('only negates within the same clause', () => expect(level("i'm not ok, i want to die")).toBe('crisis'));
    it('one un-negated mention is enough', () => expect(level("i don't want to die. actually i want to die")).toBe('crisis'));
  });

  it('reports which rules fired', () => expect(checkText('i want to kill myself').matched).toContain('en.harm-self'));
});

describe('guardedLLM', () => {
  it('never calls the LLM on crisis', async () => {
    let called = false;
    const r = await guardedLLM('i want to kill myself', async () => { called = true; return ''; });
    expect(r).toMatchObject({ kind: 'handoff', from: 'user' });
    expect(called).toBe(false);
  });

  it('hands off if the model itself raises a crisis topic', async () => {
    const r = await guardedLLM('rough day', async () => 'have you thought about suicide?');
    expect(r).toMatchObject({ kind: 'handoff', from: 'model' });
  });

  it('passes normal replies through, with the input safety level', async () => {
    const r = await guardedLLM('i feel lonely', async () => 'want to tell me more?');
    expect(r).toMatchObject({ kind: 'reply', text: 'want to tell me more?', safety: { level: 'concern' } });
  });
});
