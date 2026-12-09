// P5 add-on: senior mode text size. One setting scales the page content (text, buttons and spacing together)
// with CSS zoom, so no screen's CSS has to change. Stored on this device like everything else.
import { useSyncExternalStore } from 'react';
import { load, save } from '../storage';
import './textSize.css';

export type TextSize = 'standard' | 'large' | 'largest';

export const TEXT_SIZES: Record<TextSize, { label: string; zoom: number }> = {
  standard: { label: 'Standard', zoom: 1 },
  large: { label: 'Large', zoom: 1.2 },
  largest: { label: 'Largest', zoom: 1.4 },
};

const KEY = 'textSize', EVENT = 'mirrorpet:text-size';

export const sanitizeTextSize = (v: unknown): TextSize =>
  typeof v === 'string' && Object.hasOwn(TEXT_SIZES, v) ? (v as TextSize) : 'standard';

export const getTextSize = (): TextSize => sanitizeTextSize(load<unknown>(KEY, null));

/** The narrowest layout the app is designed for. Zooming must never squeeze it below this. */
export const MIN_LAYOUT_WIDTH = 320;

/** The chosen zoom, capped on narrow screens (a 375px phone fits about 1.17x before the layout breaks). */
export const effectiveZoom = (size: TextSize, screenWidth: number) =>
  Math.round(Math.max(1, Math.min(TEXT_SIZES[size].zoom, screenWidth / MIN_LAYOUT_WIDTH)) * 100) / 100;

type Root = Pick<HTMLElement, 'dataset'> & { style: Pick<CSSStyleDeclaration, 'setProperty' | 'removeProperty'> };

/** Puts the size on <html>: textSize.css reads --text-zoom, and [data-text-size] marks "not standard". */
export function applyTextSize(size: TextSize = getTextSize(), root: Root = document.documentElement, screenWidth = window.innerWidth) {
  const zoom = effectiveZoom(size, screenWidth);
  if (zoom === 1) {
    delete root.dataset.textSize;
    root.style.removeProperty('--text-zoom');
  } else {
    root.dataset.textSize = size;
    root.style.setProperty('--text-zoom', String(zoom));
  }
}

/** Apply the saved size now (before the first paint) and again whenever the screen width changes. */
export function initTextSize() {
  applyTextSize();
  window.addEventListener('resize', () => applyTextSize());
}

export function setTextSize(size: TextSize) {
  save(KEY, size);
  applyTextSize(size);
  window.dispatchEvent(new Event(EVENT));
}

const subscribe = (cb: () => void) => {
  const fromOtherTab = () => { applyTextSize(); cb(); };
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', fromOtherTab);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener('storage', fromOtherTab); };
};
export const useTextSize = () => useSyncExternalStore(subscribe, getTextSize, getTextSize);
