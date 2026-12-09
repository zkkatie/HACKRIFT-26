import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { DrawnPet } from './DrawnPet';
import { PLACEHOLDER_RIG } from './placeholder';
import { NEUTRAL_FRAME } from '../contracts';

describe('DrawnPet eye masks', () => {
  it('give every eye mask explicit bounds around that eye (so cropped views never hide a pupil)', () => {
    const html = renderToStaticMarkup(<DrawnPet rig={PLACEHOLDER_RIG} frame={{ ...NEUTRAL_FRAME, faceFound: true }} still crop={{ x: 400, y: 300, w: 200, h: 200 }} />);
    const masks = html.match(/<mask [^>]*>/g) ?? [];
    expect(masks.length).toBe(2);
    for (const m of masks) for (const attr of ['x=', 'y=', 'width=', 'height=']) expect(m).toContain(attr);
    const r = PLACEHOLDER_RIG.parts.rEyeWhite!;
    expect(html).toContain(`x="${r.x - r.w}"`);
  });
});

import { bounds } from './DrawnPet';
describe('framing', () => {
  it('keeps the character centred when a sometimes-visible layer (angry mark) sits off to one side', () => {
    const L = (x: number, y: number, w: number, h: number) => ({ url: '', x, y, w, h });
    const rig = { ...PLACEHOLDER_RIG, extras: [], parts: { body: L(300, 200, 400, 600), angry: L(900, 100, 80, 80), tears: L(0, 400, 40, 80) } };
    const b = bounds(rig);
    expect(b.x + b.w / 2).toBeCloseTo(500); // body centre
  });
});
describe('framing on the body', () => {
  it('centres on the body even with an extra layer off to one side, and still fits it', () => {
    const L = (x: number, y: number, w: number, h: number) => ({ url: '', x, y, w, h });
    const rig = { ...PLACEHOLDER_RIG, extras: [L(760, 300, 100, 100)], parts: { body: L(300, 200, 400, 600) } };
    const b = bounds(rig);
    expect(b.x + b.w / 2).toBeCloseTo(500);
    expect(b.x + b.w).toBeGreaterThanOrEqual(860);
  });
});
