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
