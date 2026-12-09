import { describe, expect, it } from 'vitest';
import { installMode } from './installPrompt';

describe('installMode', () => {
  it('already installed wins over everything', () => expect(installMode({ standalone: true, canPrompt: true, ios: true })).toBe('installed'));
  it('Chrome, Edge, Android: the real install prompt', () => expect(installMode({ standalone: false, canPrompt: true, ios: false })).toBe('prompt'));
  it('iPhone / iPad: the two taps in Safari', () => expect(installMode({ standalone: false, canPrompt: false, ios: true })).toBe('ios'));
  it('Firefox and others: explain which browsers can', () => expect(installMode({ standalone: false, canPrompt: false, ios: false })).toBe('unsupported'));
});
