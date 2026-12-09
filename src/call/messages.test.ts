import { describe, expect, it } from 'vitest';
import { NEUTRAL_FRAME } from '../contracts';
import { readCallMessage } from './messages';

describe('call message validation', () => {
  it('accepts legacy expression frames and sends only supported fields', () => {
    const message = readCallMessage({ type: 'frame', frame: { ...NEUTRAL_FRAME, extra: true } });
    expect(message).toEqual({ type: 'frame', frame: NEUTRAL_FRAME });
    expect(message?.type === 'frame' && Object.hasOwn(message.frame, 'extra')).toBe(false);
  });

  it('accepts current expressions with arm poses and gestures', () => {
    const frame = { ...NEUTRAL_FRAME, arms: { l: [0.1, 0.5] }, gesture: 'Victory', mouthWide: 0.6 };
    expect(readCallMessage({ type: 'frame', frame })).toEqual({ type: 'frame', frame });
  });

  it('ignores incomplete or invalid frames and avatar configs', () => {
    expect(readCallMessage({ type: 'frame', frame: { smile: 0.3 } })).toBeUndefined();
    expect(readCallMessage({ type: 'frame', frame: { ...NEUTRAL_FRAME, arms: { l: [0] } } })).toBeUndefined();
    expect(readCallMessage({ type: 'look', look: { kind: 'avatar', avatar: null } })).toBeUndefined();
    expect(readCallMessage(null)).toBeUndefined();
  });

  it('preserves a 2D avatar selection', () => {
    expect(readCallMessage({ type: 'look', look: null })).toEqual({ type: 'look', look: null });
  });

  it('accepts a shared week or a stop-sharing message, and nothing malformed', () => {
    const week = { from: '2026-12-03', to: '2026-12-09', days: [{ date: '2026-12-08', mood: 2, energy: 3 }], status: 'lower', reasons: ['Mood has been lower than my usual'], notes: [] };
    expect(readCallMessage({ type: 'week', week })).toEqual({ type: 'week', week });
    expect(readCallMessage({ type: 'week', week: null })).toEqual({ type: 'week', week: null });
    expect(readCallMessage({ type: 'week', week: { ...week, days: 'lots' } })).toBeUndefined();
    expect(readCallMessage({ type: 'week' })).toBeUndefined();
  });
});
