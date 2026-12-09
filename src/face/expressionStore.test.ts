import { describe, expect, it } from 'vitest';
import { NEUTRAL_FRAME } from '../contracts';
import { createExpressionStore } from './expressionStore';

describe('avatar pose history', () => {
  it('keeps the last visible pose while publishing that tracking was lost', () => {
    const source = createExpressionStore();
    const tracked = { ...NEUTRAL_FRAME, t: 100, faceFound: true, headRoll: 0.25, mouthOpen: 0.3 };
    const missing = { ...NEUTRAL_FRAME, t: 130 };
    source.publish(tracked);
    source.publish(missing);
    expect(source.getSnapshot()).toBe(missing);
    expect(source).toHaveProperty('getLastTracked');
    expect(source.getLastTracked()).toBe(tracked);

    const resumed = { ...tracked, t: 160, headRoll: -0.1 };
    source.publish(resumed);
    expect(source.getLastTracked()).toBe(resumed);
  });

  it('starts with no held pose and clears the pose when the stream explicitly resets', () => {
    const source = createExpressionStore();
    expect(source).toHaveProperty('getLastTracked');
    source.publish({ ...NEUTRAL_FRAME, t: 40 });
    expect(source.getLastTracked()).toBeUndefined();
    source.publish({ ...NEUTRAL_FRAME, t: 60, faceFound: true });
    source.publish(NEUTRAL_FRAME);
    expect(source.getLastTracked()).toBeUndefined();
  });
});
