// Stores the imported drawing in IndexedDB (images are too big for localStorage) and shares it app-wide.
import { useSyncExternalStore } from 'react';
import type { DrawnRig } from './types';
import { PLACEHOLDER_RIG } from './placeholder';
import { dressDrawing, sanitizeEdits } from '../creator/dress';
import { measureHead } from '../creator/headShape';

const DB = 'mirrorpet-drawn', STORE = 'rigs', KEY = 'mine', EVENT = 'mirrorpet:drawn';
let cache: DrawnRig | null = null;     // the drawing as uploaded (+ its studio edits in `dress`)
let dressed: DrawnRig | null = null;   // the drawing with those edits applied
const setCache = (r: DrawnRig | null) => { cache = r; dressed = r ? dressDrawing(r, sanitizeEdits(r.dress)) : null; };

function db(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((res, rej) => {
    const req = run(d.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

const notify = () => window.dispatchEvent(new Event(EVENT));

/** Load the saved drawing once at startup (falls back to the built-in placeholder). */
export async function initDrawn() {
  try { setCache((await tx<DrawnRig | undefined>('readonly', s => s.get(KEY))) ?? null); } catch { setCache(null); }
  notify();
  // Drawings saved before head measuring existed: measure once so hair fits their real shape.
  if (cache && !cache.head) {
    const head = await measureHead(cache);
    if (head && cache && !cache.head) await saveDrawn({ ...cache, head });
  }
}

export async function saveDrawn(rig: DrawnRig) {
  setCache(rig); notify();
  try { await tx('readwrite', s => s.put(rig, KEY)); } catch { /* storage unavailable: kept for this session */ }
}

export async function clearDrawn() {
  setCache(null); notify();
  try { await tx('readwrite', s => s.delete(KEY)); } catch { /* ignore */ }
}

const subscribe = (cb: () => void) => { window.addEventListener(EVENT, cb); return () => window.removeEventListener(EVENT, cb); };
const get = () => dressed ?? PLACEHOLDER_RIG;
const getBase = () => cache ?? PLACEHOLDER_RIG;
const getCustom = () => cache;

/** The drawing to show (with any studio edits): yours if imported, otherwise the placeholder. */
export const useDrawnRig = () => useSyncExternalStore(subscribe, get, get);
/** The drawing exactly as uploaded (the studio dresses this). */
export const useDrawnBase = () => useSyncExternalStore(subscribe, getBase, getBase);
export const useHasCustomDrawing = () => useSyncExternalStore(subscribe, getCustom, getCustom) !== null;
