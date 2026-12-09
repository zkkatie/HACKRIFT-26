// Stores imported drawings in IndexedDB (images are too big for localStorage) and shares them app-wide.
// Every upload is kept in a small library, so switching to a ready-made avatar never loses a drawing:
// you can pick it again from "Your drawings". One drawing is "active" (the one the pet uses in drawing mode).
import { useSyncExternalStore } from 'react';
import type { DrawnRig } from './types';
import { PLACEHOLDER_RIG } from './placeholder';
import { dressDrawing, sanitizeEdits } from '../creator/dress';
import { measureHead } from '../creator/headShape';

const DB = 'mirrorpet-drawn', STORE = 'rigs', KEY = 'mine', LIB = 'lib:', EVENT = 'mirrorpet:drawn';
export const MAX_DRAWINGS = 12;
let cache: DrawnRig | null = null;     // the active drawing as uploaded (+ its studio edits in `dress`)
let dressed: DrawnRig | null = null;   // the active drawing with those edits applied
let library: DrawnRig[] = [];          // every kept drawing, newest first
const setCache = (r: DrawnRig | null) => { cache = r; dressed = r ? dressDrawing(r, sanitizeEdits(r.dress)) : null; };
const newId = () => `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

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
const putLib = (r: DrawnRig) => { library = [r, ...library.filter(x => x.id !== r.id)].slice(0, MAX_DRAWINGS); };

/** Load the drawings once at startup (falls back to the built-in placeholder). */
export async function initDrawn() {
  try {
    const [active, keys] = await Promise.all([
      tx<DrawnRig | undefined>('readonly', s => s.get(KEY)),
      tx<IDBValidKey[]>('readonly', s => s.getAllKeys()),
    ]);
    const libKeys = keys.filter(k => typeof k === 'string' && k.startsWith(LIB));
    const rigs = await Promise.all(libKeys.map(k => tx<DrawnRig | undefined>('readonly', s => s.get(k))));
    library = (rigs.filter(Boolean) as DrawnRig[]).sort((a, b) => (b.id ?? '').localeCompare(a.id ?? ''));
    setCache(active ?? null);
    // Drawings saved before the library existed: give them an id and keep them in it.
    if (cache && !cache.id) await saveDrawn({ ...cache, id: newId() });
    else if (cache && !library.some(r => r.id === cache!.id)) putLib(cache);
  } catch { setCache(null); }
  notify();
  // Drawings saved before head measuring existed: measure once so hair fits their real shape.
  if (cache && !cache.head) {
    const head = await measureHead(cache);
    if (head && cache && !cache.head) await saveDrawn({ ...cache, head });
  }
}

/** Make this the active drawing and keep it in the library. A new upload (no id) is added as a new drawing. */
export async function saveDrawn(rig: DrawnRig) {
  const r = rig.id ? rig : { ...rig, id: newId() };
  const dropped = library.length >= MAX_DRAWINGS && !library.some(x => x.id === r.id) ? library[library.length - 1] : null;
  setCache(r); putLib(r); notify();
  try {
    await tx('readwrite', s => s.put(r, KEY));
    await tx('readwrite', s => s.put(r, LIB + r.id));
    if (dropped) await tx('readwrite', s => s.delete(LIB + dropped.id));
  } catch { /* storage unavailable: kept for this session */ }
}

/** Switch back to a drawing you uploaded before. */
export async function selectDrawing(id: string) {
  const r = library.find(x => x.id === id);
  if (!r) return;
  setCache(r); notify();
  try { await tx('readwrite', s => s.put(r, KEY)); } catch { /* ignore */ }
}

/** Remove one drawing for good. If it was active, the next newest becomes active. */
export async function deleteDrawing(id: string) {
  library = library.filter(x => x.id !== id);
  const wasActive = cache?.id === id;
  if (wasActive) setCache(library[0] ?? null);
  notify();
  try {
    await tx('readwrite', s => s.delete(LIB + id));
    if (wasActive) {
      const next = cache;
      if (next) await tx('readwrite', s => s.put(next, KEY));
      else await tx('readwrite', s => s.delete(KEY));
    }
  } catch { /* ignore */ }
}

/** Remove every drawing (used by "delete all my data"). */
export async function clearDrawn() {
  setCache(null); library = []; notify();
  try { await tx('readwrite', s => s.clear()); } catch { /* ignore */ }
}

const subscribe = (cb: () => void) => { window.addEventListener(EVENT, cb); return () => window.removeEventListener(EVENT, cb); };
const get = () => dressed ?? PLACEHOLDER_RIG;
const getBase = () => cache ?? PLACEHOLDER_RIG;
const getCustom = () => cache;
const getLibrary = () => library;

/** The drawing to show (with any studio edits): yours if imported, otherwise the placeholder. */
export const useDrawnRig = () => useSyncExternalStore(subscribe, get, get);
/** The drawing exactly as uploaded (the studio dresses this). */
export const useDrawnBase = () => useSyncExternalStore(subscribe, getBase, getBase);
export const useHasCustomDrawing = () => useSyncExternalStore(subscribe, getCustom, getCustom) !== null;
/** Every drawing you've uploaded, newest first. */
export const useDrawings = () => useSyncExternalStore(subscribe, getLibrary, getLibrary);
