import { describe, expect, it } from 'vitest';
import { pickVoice } from './voice';

const v = (name: string, lang = 'en-US') => ({ name, lang }) as SpeechSynthesisVoice;
describe('gentle voice', () => {
  it('prefers a known gentle female English voice', () => {
    expect(pickVoice([v('Microsoft David'), v('Microsoft Zira'), v('Microsoft Jenny Online')])?.name).toBe('Microsoft Jenny Online');
    expect(pickVoice([v('Alex'), v('Samantha')])?.name).toBe('Samantha');
    expect(pickVoice([v('Daniel', 'en-GB'), v('Google UK English Female', 'en-GB')])?.name).toBe('Google UK English Female');
  });
  it('falls back sensibly, and ignores other languages', () => {
    expect(pickVoice([v('Thomas', 'fr-FR'), v('Some Female Voice')])?.name).toBe('Some Female Voice');
    expect(pickVoice([v('Thomas', 'fr-FR')])).toBeNull();
  });
});

describe('voices for other languages', () => {
  const v = (name: string, lang: string) => ({ name, lang } as SpeechSynthesisVoice);
  it('picks a Chinese, Malay or Tamil voice for those languages', () => {
    const list = [v('Microsoft Jenny', 'en-US'), v('Microsoft Xiaoxiao', 'zh-CN'), v('Microsoft Yasmin', 'ms-MY'), v('Google தமிழ்', 'ta-IN')];
    expect(pickVoice(list, 'zh')?.name).toContain('Xiaoxiao');
    expect(pickVoice(list, 'ms')?.name).toContain('Yasmin');
    expect(pickVoice(list, 'ta')?.lang).toBe('ta-IN');
    expect(pickVoice(list)?.name).toContain('Jenny');
  });
});
