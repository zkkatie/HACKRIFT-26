import { describe, expect, it } from 'vitest';
import { looksCantonese, pickVoice } from './voice';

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

describe('dialects and local accents', () => {
  const v = (name: string, lang: string) => ({ name, lang } as SpeechSynthesisVoice);
  const list = [v('Microsoft Jenny', 'en-US'), v('Microsoft Luna', 'en-SG'), v('Microsoft Xiaoxiao', 'zh-CN'), v('Microsoft HiuMaan', 'zh-HK'), v('Microsoft Venba', 'ta-SG'), v('Google தமிழ்', 'ta-IN')];
  it('speaks Cantonese with a Hong Kong voice, and Mandarin never with one', () => {
    expect(pickVoice(list, 'yue')?.name).toContain('HiuMaan');
    expect(pickVoice(list, 'zh')?.name).toContain('Xiaoxiao');
    expect(pickVoice([v('Microsoft HiuMaan', 'zh-HK')], 'zh')).toBeNull();
  });
  it('prefers Singapore voices', () => {
    expect(pickVoice(list, 'en-SG')?.name).toContain('Luna');
    expect(pickVoice(list, 'ta')?.name).toContain('Venba');
  });
  it('falls back to a normal English voice when there is no Singapore one', () => {
    expect(pickVoice([v('Microsoft Jenny', 'en-US')], 'en-SG')?.name).toContain('Jenny');
  });
  it('spots written Cantonese', () => {
    expect(looksCantonese('我好攰，瞓唔着')).toBe(true);
    expect(looksCantonese('我很累，睡不着')).toBe(false);
  });
});

describe('male voices', () => {
  const v = (name: string, lang: string) => ({ name, lang } as SpeechSynthesisVoice);
  const list = [v('Microsoft Jenny', 'en-US'), v('Microsoft Guy', 'en-US'), v('Microsoft Wayne', 'en-SG'), v('Microsoft Xiaoxiao', 'zh-CN'), v('Microsoft Yunxi', 'zh-CN')];
  it('picks a male voice for a male pet', () => {
    expect(pickVoice(list, 'en', 'male')?.name).toContain('Guy');
    expect(pickVoice(list, 'en-SG', 'male')?.name).toContain('Wayne');
    expect(pickVoice(list, 'zh', 'male')?.name).toContain('Yunxi');
  });
  it('still talks (in the female voice) when the device has no male one', () => {
    expect(pickVoice([v('Microsoft Xiaoxiao', 'zh-CN')], 'zh', 'male')?.name).toContain('Xiaoxiao');
  });
});
