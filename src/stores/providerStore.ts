import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ProviderConfig } from '../domains/ai/types';
import { DEFAULT_PROVIDERS } from '../services/ai/registryDefaults';
import { loadLegacyApiConfigs, migrateLegacyApiConfigs } from '../services/ai/legacyMigration';

type Updater<T> = T | ((prev: T) => T);

type ProviderState = {
  providers: ProviderConfig[];
  setProviders: (updater: Updater<ProviderConfig[]>) => void;
  upsertProvider: (provider: ProviderConfig) => void;
  removeProvider: (id: string) => void;
  resetProviders: () => void;
};

const PROVIDER_KEY = 'paicanvas_providers';

const safeParse = (value: string | null): ProviderConfig[] | null => {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : null;
  } catch (e) {
    return null;
  }
};

const mergeDefaultProviders = (providers: ProviderConfig[]): ProviderConfig[] => {
  const map = new Map(DEFAULT_PROVIDERS.map((provider) => [provider.id, { ...provider }]));
  providers.forEach((provider) => {
    if (!provider?.id) return;
    const existing = map.get(provider.id);
    map.set(provider.id, existing ? { ...existing, ...provider } : provider);
  });
  return Array.from(map.values());
};

const getInitialProviders = (): ProviderConfig[] => {
  try {
    const saved = safeParse(localStorage.getItem(PROVIDER_KEY));
    if (saved && saved.length > 0) return mergeDefaultProviders(saved);
  } catch (e) {
    // ignore
  }
  const legacy = loadLegacyApiConfigs();
  if (legacy && legacy.length > 0) {
    return mergeDefaultProviders(migrateLegacyApiConfigs(legacy).providers);
  }
  return mergeDefaultProviders([]);
};

export const useProviderStore = create<ProviderState>()(
  persist(
    (set, get) => ({
      providers: getInitialProviders(),
      setProviders: (updater) =>
        set((state) => ({
          providers: mergeDefaultProviders(
            typeof updater === 'function' ? updater(state.providers) : updater,
          ),
        })),
      upsertProvider: (provider) =>
        set((state) => {
          const next = state.providers.slice();
          const index = next.findIndex((p) => p.id === provider.id);
          if (index >= 0) {
            next[index] = { ...next[index], ...provider };
          } else {
            next.push(provider);
          }
          return { providers: mergeDefaultProviders(next) };
        }),
      removeProvider: (id) =>
        set((state) => ({ providers: state.providers.filter((p) => p.id !== id) })),
      resetProviders: () => set({ providers: mergeDefaultProviders([]) }),
    }),
    {
      name: PROVIDER_KEY,
      merge: (persistedState, currentState) => {
        const typedPersisted = persistedState as Partial<ProviderState> | undefined;
        return {
          ...currentState,
          ...typedPersisted,
          providers: mergeDefaultProviders(typedPersisted?.providers ?? currentState.providers),
        };
      },
    },
  ),
);
