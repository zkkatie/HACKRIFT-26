import { describe, expect, it } from 'vitest';
import { decide, localVotes, type Vote } from './consensus';
import { LIBRARY } from './library';

const v = (judge: string, topic: string | null, risk: Vote['risk'] = 'none', weight = 1, kind: Vote['kind'] = 'on-device'): Vote => ({ judge, kind, topic, risk, weight });

describe('safety-first consensus', () => {
  it('any judge seeing a crisis overrides every vote', () => {
    const d = decide([v('a', 'sleep'), v('b', 'sleep'), v('c', null, 'crisis', 1.5, 'cloud')]);
    expect(d.kind).toBe('handoff');
  });
  it('crisis words go to people even with no AI', () => {
    expect(decide(localVotes('i want to end my life')).kind).toBe('handoff');
    expect(decide(localVotes('i want to kill myself')).kind).toBe('handoff');
  });
  it('picks the card with a clear majority', () => {
    const d = decide([v('a', 'lonely'), v('b', 'lonely'), v('c', 'low', 'none', 1.5, 'cloud')]);
    expect(d).toMatchObject({ kind: 'card', id: 'lonely' });
  });
  it('says it is unsure instead of guessing on a split', () => {
    const d = decide([v('a', 'lonely'), v('b', 'sleep'), v('c', 'anger')]);
    expect(d.kind).toBe('unsure');
    if (d.kind === 'unsure') expect(d.options.length).toBe(3);
  });
  it('failed judges do not count', () => {
    const d = decide([v('a', 'sleep'), { ...v('cloud', null, 'none', 1.5, 'cloud'), error: 'timed out' }]);
    expect(d).toMatchObject({ kind: 'card', id: 'sleep' });
  });
  it.each([
    ['I feel so lonely these days', 'lonely'],
    ['my heart is racing and I think it is a panic attack', 'panic'],
    ["I can't sleep at night", 'sleep'],
    ['my grandma passed away last week', 'grief'],
    ['I keep snapping at people, I am so angry', 'anger'],
    ['exams are next week and I cannot focus on studying', 'exams'],
    ['my friend has been really down, how can I help', 'help-friend'],
    ['who can I call for help in singapore', 'sg-help'],
    ['I cannot stop worrying about everything', 'worry'],
    ['I have been feeling really down and sad', 'low'],
  ])('on-device judges agree: "%s" → %s', (text, id) => {
    expect(decide(localVotes(text))).toMatchObject({ kind: 'card', id });
  });
  it('off-topic questions get no made-up answer', () => {
    expect(decide(localVotes('what is the capital of France')).kind).toBe('unsure');
  });
  it('every card cites https NHS, WHO or Singapore government pages', () => {
    for (const c of LIBRARY) expect(c.source.url).toMatch(/^https:\/\/(www\.)?(nhs\.uk|who\.int|moh\.gov\.sg)\//);
  });
});
