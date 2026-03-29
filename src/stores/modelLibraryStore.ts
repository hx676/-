import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ModelLibraryEntry } from '../domains/ai/types';
import { DEFAULT_MODEL_LIBRARY } from '../services/ai/modelLibraryDefaults';

type Updater<T> = T | ((prev: T) => T);

type ModelLibraryState = {
  entries: ModelLibraryEntry[];
  setEntries: (updater: Updater<ModelLibraryEntry[]>) => void;
  upsertEntry: (entry: ModelLibraryEntry) => void;
  removeEntry: (id: string) => void;
  resetEntries: () => void;
};

const MODEL_LIBRARY_KEY = 'paicanvas_model_library';

const safeParse = (value: string | null): ModelLibraryEntry[] | null => {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : null;
  } catch (e) {
    return null;
  }
};

const mergeDefaultEntries = (entries: ModelLibraryEntry[]): ModelLibraryEntry[] => {
  const map = new Map(DEFAULT_MODEL_LIBRARY.map((entry) => [entry.id, { ...entry }]));
  entries.forEach((entry) => {
    if (!entry?.id) return;
    const existing = map.get(entry.id);
    map.set(entry.id, existing ? { ...existing, ...entry } : entry);
  });
  return Array.from(map.values());
};

const getInitialEntries = (): ModelLibraryEntry[] => {
  try {
    const saved = safeParse(localStorage.getItem(MODEL_LIBRARY_KEY));
    if (saved && saved.length > 0) return mergeDefaultEntries(saved);
  } catch (e) {
    // ignore
  }
  return mergeDefaultEntries([]);
};

export const useModelLibraryStore = create<ModelLibraryState>()(
  persist(
    (set) => ({
      entries: getInitialEntries(),
      setEntries: (updater) =>
        set((state) => ({
          entries: mergeDefaultEntries(
            typeof updater === 'function' ? updater(state.entries) : updater,
          ),
        })),
      upsertEntry: (entry) =>
        set((state) => {
          const next = state.entries.slice();
          const index = next.findIndex((e) => e.id === entry.id);
          if (index >= 0) {
            next[index] = { ...next[index], ...entry };
          } else {
            next.push(entry);
          }
          return { entries: mergeDefaultEntries(next) };
        }),
      removeEntry: (id) => set((state) => ({ entries: state.entries.filter((e) => e.id !== id) })),
      resetEntries: () => set({ entries: mergeDefaultEntries([]) }),
    }),
    {
      name: MODEL_LIBRARY_KEY,
    },
  ),
);
