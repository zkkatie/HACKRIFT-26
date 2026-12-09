import { describe, expect, it } from 'vitest';
import { micHelp } from './micHelp';

describe('micHelp', () => {
  it('explains each failure', () => {
    (globalThis as any).window = { isSecureContext: true };
    (globalThis as any).navigator ??= {};
    Object.defineProperty(globalThis.navigator, 'mediaDevices', { value: { getUserMedia() {} }, configurable: true });
    expect(micHelp({ name: 'NotAllowedError' })).toMatch(/blocked/);
    expect(micHelp({ name: 'NotReadableError' })).toMatch(/busy/);
    expect(micHelp({ name: 'NotFoundError' })).toMatch(/No microphone/);
    (globalThis as any).window = { isSecureContext: false };
    expect(micHelp({ name: 'NotAllowedError' })).toMatch(/secure page/);
    delete (globalThis as any).window;
  });
});
