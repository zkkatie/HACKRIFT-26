// The studio avatar is stored as its settings only (tiny), separate from any uploaded drawing,
// so making a studio avatar never replaces the PNG/PSD someone imported.
import { useMemo, useSyncExternalStore } from 'react';
import { load, save } from '../storage';
import { DEFAULT_CREATOR, sanitizeCreator, type CreatorConfig } from './creatorConfig';
import { generateRig } from './generate';

const KEY = 'creator', EVENT = 'mirrorpet:creator';
let cache: CreatorConfig | null = null;
const get = () => (cache ??= sanitizeCreator(load<unknown>(KEY, null)) ?? DEFAULT_CREATOR);
const sub = (cb: () => void) => { window.addEventListener(EVENT, cb); return () => window.removeEventListener(EVENT, cb); };

export function saveStudio(c: CreatorConfig) {
  cache = c; save(KEY, c); window.dispatchEvent(new Event(EVENT));
}
export function clearStudioCache() { cache = null; }

export const useStudioConfig = () => useSyncExternalStore(sub, get, get);

export function useStudioRig() {
  const c = useStudioConfig();
  return useMemo(() => ({ ...generateRig(c), creator: c }), [c]);
}

// ---------- saved designs: a small list of the user's own avatars ----------
const SAVED = 'creator-saved', SAVED_EVENT = 'mirrorpet:creator-saved', MAX_SAVED = 12;
let savedCache: CreatorConfig[] | null = null;
const getSaved = () => (savedCache ??= (load<unknown[]>(SAVED, []) ?? []).map(sanitizeCreator).filter((c): c is CreatorConfig => !!c));
const subSaved = (cb: () => void) => { window.addEventListener(SAVED_EVENT, cb); return () => window.removeEventListener(SAVED_EVENT, cb); };
const writeSaved = (list: CreatorConfig[]) => { savedCache = list; save(SAVED, list); window.dispatchEvent(new Event(SAVED_EVENT)); };

export const useSavedDesigns = () => useSyncExternalStore(subSaved, getSaved, getSaved);

/** Saves (or updates, by name) a design at the front of the list. */
export function saveDesign(c: CreatorConfig) {
  const name = c.name.trim() || 'My avatar';
  writeSaved([{ ...c, name }, ...getSaved().filter(d => d.name !== name)].slice(0, MAX_SAVED));
}
export function deleteDesign(name: string) { writeSaved(getSaved().filter(d => d.name !== name)); }
export function clearSavedCache() { savedCache = null; }
