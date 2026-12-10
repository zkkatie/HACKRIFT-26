import { describe, expect, it } from 'vitest';
import { voiceNoteHelp } from './voiceNoteHelp';

const err = (name: string) => Object.assign(new Error(name), { name });

describe('voice note failure messages', () => {
  it('a failed model download is not blamed on the microphone', () => {
    expect(voiceNoteHelp('model', new Error('Failed to fetch'))).toMatch(/download the speech model/);
    expect(voiceNoteHelp('model', err('NotReadableError'))).not.toMatch(/microphone/i);
  });
  it('a microphone held by another app (Discord, Zoom) says so', () => {
    expect(voiceNoteHelp('mic', err('NotReadableError'))).toMatch(/busy in another app.*Discord/);
    expect(voiceNoteHelp('mic', err('AbortError'))).toMatch(/busy/);
  });
  it('denied, missing and insecure each get their own fix', () => {
    expect(voiceNoteHelp('mic', err('NotAllowedError'))).toMatch(/permission was denied/);
    expect(voiceNoteHelp('mic', err('NotFoundError'))).toMatch(/No microphone found/);
    expect(voiceNoteHelp('mic', err('NotAllowedError'), false)).toMatch(/secure page/);
  });
  it('anything else names the error so it can be looked up', () => {
    expect(voiceNoteHelp('mic', err('TypeError'))).toMatch(/\(TypeError\)/);
    expect(voiceNoteHelp('mic', 'weird')).toBe('Could not use the microphone. Check your sound settings, or type instead.');
  });
});
