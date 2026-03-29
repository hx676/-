import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ModelConfig } from '../domains/ai/types';
import { DEFAULT_API_CONFIGS, buildDefaultModels } from '../services/ai/registryDefaults'; // 统一从 registryDefaults 导入完整预设
import { loadLegacyApiConfigs, migrateLegacyApiConfigs } from '../services/ai/legacyMigration';

type Updater<T> = T | ((prev: T) => T);

type ModelState = {
  models: ModelConfig[];
  deletedModelIds: string[];
  setModels: (updater: Updater<ModelConfig[]>) => void;
  upsertModel: (model: ModelConfig) => void;
  removeModel: (id: string) => void;
  restoreProviderDefaults: (providerId: string) => void;
  resetModels: () => void;
};

const MODEL_KEY = 'paicanvas_models';

const safeParse = (value: string | null): ModelConfig[] | null => {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : null;
  } catch (e) {
    return null;
  }
};

const mergeDefaultModels = (models: ModelConfig[], deletedModelIds: string[] = []): ModelConfig[] => {
  const defaults = buildDefaultModels(DEFAULT_API_CONFIGS).concat([
    {
      id: 'grsai-nano-banana-2',
      providerId: 'grsai',
      type: 'Image',
      modelName: 'nano-banana-2',
      displayName: 'GRSAI Nano Banana 2',
      enabled: true,
    } as ModelConfig,
  ]);
  const map = new Map();
  // 只添加没有被删除的默认模型
  defaults.forEach(model => {
    if (!deletedModelIds.includes(model.id)) {
      map.set(model.id, { ...model });
    }
  });
  
  models.forEach((model) => {
    if (!model?.id) return;
    const existing = map.get(model.id);
    map.set(model.id, existing ? { ...existing, ...model } : model);
  });
  return Array.from(map.values());
};

const getInitialModels = (): ModelConfig[] => {
  try {
    const saved = safeParse(localStorage.getItem(MODEL_KEY));
    if (saved && saved.length > 0) return mergeDefaultModels(saved);
  } catch (e) {
    // ignore
  }
  const legacy = loadLegacyApiConfigs();
  if (legacy && legacy.length > 0) {
    return mergeDefaultModels(migrateLegacyApiConfigs(legacy).models);
  }
  return mergeDefaultModels([]);
};

export const useModelStore = create<ModelState>()(
  persist(
    (set) => ({
      models: getInitialModels(),
      deletedModelIds: [] as string[],
      setModels: (updater) =>
        set((state) => ({
          models: mergeDefaultModels(
            typeof updater === 'function' ? updater(state.models) : updater,
            state.deletedModelIds
          ),
        })),
      upsertModel: (model) =>
        set((state) => {
          const next = state.models.slice();
          const index = next.findIndex((m) => m.id === model.id);
          if (index >= 0) {
            next[index] = { ...next[index], ...model };
          } else {
            next.push(model);
          }
          return { models: mergeDefaultModels(next, state.deletedModelIds) };
        }),
      removeModel: (id) =>
        set((state) => {
          const currentDeleted = state.deletedModelIds || [];
          const newDeleted = currentDeleted.includes(id) ? currentDeleted : [...currentDeleted, id];
          return {
            models: (state.models || []).filter((m) => m.id !== id),
            deletedModelIds: newDeleted
          };
        }),
      restoreProviderDefaults: (providerId) =>
        set((state) => {
          const currentDeleted = state.deletedModelIds || [];
          // 只保留不属于该供应商的 deletedModelIds
          const remainingDeleted = currentDeleted.filter(id => {
            const def = buildDefaultModels(DEFAULT_API_CONFIGS).find(d => d.id === id);
            return def?.providerId !== providerId;
          });
          return {
            deletedModelIds: remainingDeleted,
            models: mergeDefaultModels(state.models || [], remainingDeleted)
          };
        }),
      resetModels: () => set({ models: mergeDefaultModels([]), deletedModelIds: [] }),
    }),
    {
      name: MODEL_KEY,
      merge: (persistedState, currentState) => {
        const typedPersisted = persistedState as Partial<ModelState> | undefined;
        const mergedDeletedIds = typedPersisted?.deletedModelIds ?? currentState.deletedModelIds;
        return {
          ...currentState,
          ...typedPersisted,
          deletedModelIds: mergedDeletedIds,
          models: mergeDefaultModels(typedPersisted?.models ?? currentState.models, mergedDeletedIds),
        };
      },
    },
  ),
);
