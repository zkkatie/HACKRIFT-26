// Stores the imported drawing in IndexedDB (images are too big for localStorage) and shares it app-wide.
import { useSyncExternalStore } from 'react';
import type { DrawnRig } from './types';
import { PLACEHOLDER_RIG } from './placeholder';

const DB = 'mirrorpet-drawn', STORE = 'rigs', KEY = 'mine', EVENT = 'mirrorpet:drawn';
let cache: DrawnRig | null = null;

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
  try { cache = (await tx<DrawnRig | undefined>('readonly', s => s.get(KEY))) ?? null; } catch { cache = null; }
  notify();
}

export async function saveDrawn(rig: DrawnRig) {
  cache = rig; notify();
  try { await tx('readwrite', s => s.put(rig, KEY)); } catch { /* storage unavailable: kept for this session */ }
}

export async function clearDrawn() {
  cache = null; notify();
  try { await tx('readwrite', s => s.delete(KEY)); } catch { /* ignore */ }
}

const subscribe = (cb: () => void) => { window.addEventListener(EVENT, cb); return () => window.removeEventListener(EVENT, cb); };
const get = () => cache ?? PLACEHOLDER_RIG;
const getCustom = () => cache;

/** The drawing to show: yours if imported, otherwise the placeholder. */
export const useDrawnRig = () => useSyncExternalStore(subscribe, get, get);
export const useHasCustomDrawing = () => useSyncExternalStore(subscribe, getCustom, getCustom) !== null;
