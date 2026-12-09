import { beforeEach, describe, expect, it } from 'vitest';
import { addFriend, cleanName, clearFriendsCache, parseHandle, removeFriend, setProfileName } from './friendsStore';

const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k), key: () => null, get length() { return mem.size; },
};

describe('friends', () => {
  beforeEach(() => { mem.clear(); clearFriendsCache(); });
  it('cleans names into handles', () => {
    expect(cleanName('Grandma Mei!')).toBe('grandmamei');
    expect(parseHandle(' Mei # 4821 ')).toBe('mei#4821');
    expect(parseHandle('https://x.app/?add=mei%234821')).toBe('mei#4821');
    expect(parseHandle('mei4821')).toBeNull();
    expect(parseHandle('m#12')).toBeNull();
  });
  it('adds, refuses self and duplicates, removes', () => {
    const me = setProfileName('Katie')!;
    expect(addFriend(`katie#${me.tag}`)).toBe('self');
    expect(addFriend('mei#4821')).toBe('added');
    expect(addFriend('MEI#4821')).toBe('exists');
    expect(addFriend('nope')).toBe('invalid');
    removeFriend('mei#4821');
    expect(addFriend('mei#4821', 'Grandma')).toBe('added');
    expect(JSON.parse(mem.get('mirrorpet:friends')!)[0].nickname).toBe('Grandma');
  });
  it('keeps the tag when renaming', () => {
    const a = setProfileName('katie')!, b = setProfileName('kat')!;
    expect(b.tag).toBe(a.tag);
    expect(setProfileName('!')).toBeNull();
  });
});
