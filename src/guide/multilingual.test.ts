import { describe, expect, it } from 'vitest';
import { checkText, guardedLLM } from '../safety/crisisFilter';
import { MORE_KEYWORDS } from './keywords';
import { detectLanguage, languageFromLocales, sanitizeLang, type Lang } from './languages';
import { LIBRARY, TOPICS, byId } from './library';
import { isGreeting, retrieve } from './retrieve';
import { CARD_TEXT, UI, localizeCard } from './translations';

const OTHER: Exclude<Lang, 'en'>[] = ['zh', 'ms', 'ta'];

describe('detectLanguage', () => {
  it.each<[string, Lang | null]>([
    ['我睡不着', 'zh'],
    ['好攰，瞓唔着', 'zh'],                       // Cantonese is written in Chinese characters
    ['எனக்குத் தூக்கம் வரவில்லை', 'ta'],
    ['saya rasa sunyi sangat', 'ms'],
    ['I feel so lonely', 'en'],
    ['wa bo lang', null],                          // Hokkien in Latin letters: keep the current language
    ['sian', null],                                // one word: can't tell
    ['very sian lah', null],                       // Singlish
  ])('%s -> %s', (text, lang) => expect(detectLanguage(text)).toBe(lang));
});

describe('languageFromLocales', () => {
  it('picks the device language', () => expect(languageFromLocales(['zh-SG', 'en-US'])).toBe('zh'));
  it('skips ones we do not have', () => expect(languageFromLocales(['fr-FR', 'ms-MY'])).toBe('ms'));
  it('defaults to English', () => expect(languageFromLocales([])).toBe('en'));
  it('rejects junk from storage', () => expect([sanitizeLang('toString'), sanitizeLang(3)]).toEqual([null, null]));
});

describe('retrieval understands other languages, Singlish and dialect', () => {
  it.each([
    ['我最近很焦虑', 'breathing'],
    ['最近好紧张，心跳很快', 'breathing'],
    ['我想太多了', 'grounding'],
    ['我感到很孤单', 'lonely'],
    ['冇人陪我', 'lonely'],                         // Cantonese
    ['我睡不着', 'sleep'],
    ['瞓唔着', 'sleep'],                            // Cantonese
    ['考试压力好大', 'stress'],
    ['我很没用', 'be-kind'],
    ['saya rasa cemas', 'breathing'],
    ['saya rasa sunyi', 'lonely'],
    ['saya tak boleh tidur', 'sleep'],
    ['banyak kerja, sangat tertekan', 'stress'],
    ['nak luah perasaan', 'reach-out'],
    ['எனக்குப் பதட்டமாக இருக்கிறது', 'breathing'],      // Tamil words take endings: பதட்டம் -> பதட்டமாக
    ['ரொம்ப கோபமாக இருக்கு', 'grounding'],
    ['மன அழுத்தமாக இருக்கிறது', 'stress'],
    ['சோகமாக இருக்கிறேன்', 'be-kind'],
    ['நான் தனிமையாக உணர்கிறேன்', 'lonely'],
    ['தூக்கம் வரவில்லை', 'sleep'],
    ['so kan cheong for the interview', 'breathing'],   // Singlish / Hokkien
    ['wa bo lang', 'lonely'],                           // Hokkien: no one
    ['exam season damn jialat', 'exams'], // now has its own exams card (was 'stress')
    ['work damn jialat', 'stress'],
  ])('"%s" -> %s', (text, id) => expect(retrieve(text)?.card.id).toBe(id));

  it('still says nothing when it has nothing good', () => expect(retrieve('今天天气怎么样')).toBeNull());
  it.each(['你好', 'hai', 'selamat pagi', 'வணக்கம்', 'hello'])('greets back: %s', t => expect(isGreeting(t)).toBe(true));
  it('extra keywords only point at real cards', () => {
    for (const id of Object.keys(MORE_KEYWORDS)) expect(byId(id), id).toBeDefined();
  });
});

describe('translations', () => {
  it.each(OTHER)('%s has every card, with the same number of steps', lang => {
    for (const card of LIBRARY) {
      const t = CARD_TEXT[lang][card.id];
      expect(t, `${lang}/${card.id}`).toBeDefined();
      expect(t.steps).toHaveLength(card.steps.length);
      expect([t.title, t.intro, ...t.steps].every(s => s.trim().length > 0)).toBe(true);
    }
  });
  it.each(OTHER)('%s keeps the English source link', lang => {
    for (const card of LIBRARY) expect(localizeCard(card, lang).source).toEqual(card.source);
  });
  it.each(['en', ...OTHER] as Lang[])('%s labels every topic chip', lang => {
    for (const id of TOPICS) expect(UI[lang].topics[id]).toBeTruthy();
  });
  it('no translated tip trips the crisis filter', () => {
    for (const lang of OTHER) for (const card of LIBRARY) {
      const c = localizeCard(card, lang);
      expect(checkText([c.title, c.intro, ...c.steps].join(' ')).level, `${lang}/${card.id}`).not.toBe('crisis');
    }
  });
});

describe('dialect and Singlish safety', () => {
  it.each(['我真系唔想活', '死咗算啦', '我想死'])('Cantonese / Chinese crisis hands off to people: %s', async text => {
    let called = false;
    const g = await guardedLLM(text, async q => { called = true; return retrieve(q)?.card.id ?? ''; });
    expect(g.kind).toBe('handoff');
    expect(called).toBe(false);
  });
  it.each(['buay tahan already', 'cannot tahan', '我好孤单', '冇人理我'])('flags concern: %s', text => expect(checkText(text).level).toBe('concern'));
});
