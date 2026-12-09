import { describe, expect, it } from 'vitest';
import { TrackingBudget } from './budget';
import { handsInView } from './pose';

describe('TrackingBudget', () => {
  it('halves the extras on a slow laptop and recovers when it speeds up', () => {
    const b = new TrackingBudget();
    for (let i = 0; i < 30; i++) b.record(10);
    expect(b.stride).toBe(1);
    for (let i = 0; i < 40; i++) b.record(40);
    expect(b.stride).toBe(2);
    for (let i = 0; i < 10; i++) b.record(18); // in between: stays slow (hysteresis)
    expect(b.stride).toBe(2);
    for (let i = 0; i < 60; i++) b.record(8);
    expect(b.stride).toBe(1);
  });
});

describe('handsInView', () => {
  const pts = (vis: number, y = 0.8) => Array.from({ length: 33 }, () => ({ x: 0.5, y, z: 0, visibility: vis }));
  it('is false with no pose or with hands out of view', () => {
    expect(handsInView(undefined)).toBe(false);
    expect(handsInView(pts(0.1))).toBe(false);
    expect(handsInView(pts(0.9, 1.3))).toBe(false); // below the frame
  });
  it('is true when a wrist or fingertip is visible', () => {
    expect(handsInView(pts(0.9))).toBe(true);
  });
});
