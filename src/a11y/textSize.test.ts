import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { MIN_LAYOUT_WIDTH, TEXT_SIZES, applyTextSize, effectiveZoom, sanitizeTextSize } from './textSize';
import { TextSizePicker } from './TextSizePicker';

const fakeRoot = () => {
  const props = new Map<string, string>();
  return {
    dataset: {} as DOMStringMap, props,
    style: { setProperty: (k: string, v: string) => void props.set(k, v), removeProperty: (k: string) => { props.delete(k); return ''; } },
  };
};

describe('sanitizeTextSize', () => {
  it.each(['standard', 'large', 'largest'])('keeps %s', s => expect(sanitizeTextSize(s)).toBe(s));
  it.each([null, 'huge', 2, 'toString', 'constructor'])('falls back to standard for %j', v => expect(sanitizeTextSize(v)).toBe('standard'));
});

describe('effectiveZoom', () => {
  it('gives the full size on a laptop', () => expect(effectiveZoom('largest', 1280)).toBe(1.4));
  it('caps it on a phone so the layout keeps its 320px', () => {
    expect(effectiveZoom('largest', 375)).toBe(1.17);
    expect(375 / effectiveZoom('largest', 375)).toBeGreaterThanOrEqual(MIN_LAYOUT_WIDTH - 1);
  });
  it('never shrinks below standard, even on a tiny screen', () => expect(effectiveZoom('largest', 280)).toBe(1));
  it('standard is always 1', () => expect(effectiveZoom('standard', 1280)).toBe(1));
});

describe('applyTextSize', () => {
  it('sets the zoom and marks the page when larger', () => {
    const root = fakeRoot();
    applyTextSize('largest', root, 1280);
    expect(root.dataset.textSize).toBe('largest');
    expect(root.props.get('--text-zoom')).toBe('1.4');
  });
  it('clears both for standard, so nothing changes for most people', () => {
    const root = fakeRoot();
    applyTextSize('large', root, 1280);
    applyTextSize('standard', root, 1280);
    expect(root.dataset.textSize).toBeUndefined();
    expect(root.props.size).toBe(0);
  });
  it('clears both when the screen is too small to zoom at all', () => {
    const root = fakeRoot();
    applyTextSize('largest', root, 300);
    expect(root.props.size).toBe(0);
  });
});

it('sizes only grow', () => {
  const zooms = Object.values(TEXT_SIZES).map(s => s.zoom);
  expect(zooms).toEqual([...zooms].sort((a, b) => a - b));
  expect(zooms[0]).toBe(1);
});

it('the picker is an accessible radio group with Standard selected by default', () => {
  const html = renderToStaticMarkup(createElement(TextSizePicker));
  expect(html).toContain('role="radiogroup"');
  expect(html.match(/role="radio"/g)).toHaveLength(3);
  expect(html).toMatch(/aria-checked="true" aria-label="Standard text"/);
  expect(html).toContain('aria-label="Largest text"');
});
