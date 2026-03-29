import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { cloneDefaultApiConfigs, DELETED_MODEL_IDS } from '../services/aiServices';

export type ApiConfig = {
  id: string;
  provider?: string;
  modelName?: string;
  type?: string;
  durations?: string[];
  apiType?: string;
  forceAsync?: boolean;
  isCustom?: boolean;
  capabilityKey?: string;
  [key: string]: unknown;
};

export type ApiStatusEntry = {
  status?: 'success' | 'failed' | 'testing' | string;
  message?: string;
  latencyMs?: number;
  [key: string]: unknown;
};

type ApiStatusMap = Record<string, ApiStatusEntry | undefined>;

type Updater<T> = T | ((prev: T) => T);

type ApiConfigState = {
  apiConfigs: ApiConfig[];
  apiTesting: string | null;
  apiStatus: ApiStatusMap;
  setApiConfigs: (updater: Updater<ApiConfig[]>) => void;
  setApiTesting: (updater: Updater<string | null>) => void;
  setApiStatus: (updater: Updater<ApiStatusMap>) => void;
  normalizeApiConfigs: () => void;
};

const API_CONFIGS_KEY = 'paicanvas_api_configs';
const safeGetItem = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    return null;
  }
};

const mergeDefaultConfigs = (configs: ApiConfig[] | unknown): ApiConfig[] => {
  const base = cloneDefaultApiConfigs() as ApiConfig[];
  const byId = new Map(base.map((c) => [c.id, c]));
  if (Array.isArray(configs)) {
    configs.forEach((c) => {
      if (!c || !c.id) return;
      if (byId.has(c.id)) {
        byId.set(c.id, { ...byId.get(c.id), ...c } as ApiConfig);
      } else {
        byId.set(c.id, c);
      }
    });
  }
  return Array.from(byId.values());
};

const normalizeApiConfigs = (configs: ApiConfig[] | unknown): ApiConfig[] => {
  let next = mergeDefaultConfigs(configs);

  const hasGpt52 = next.some((c) => c.id === 'gpt-5-2');
  if (!hasGpt52) {
    const gpt51Index = next.findIndex((c) => c.id === 'gpt-5-1');
    const insertIndex =
      gpt51Index >= 0
        ? gpt51Index + 1
        : next.findIndex((c) => c.type === 'Chat' && c.id === 'deepseek-v3');
    const finalIndex = insertIndex >= 0 ? insertIndex : next.length;
    next.splice(finalIndex, 0, {
      id: 'gpt-5-2',
      provider: 'GPT 5.2',
      modelName: 'gpt-5.2',
      type: 'Chat',
    });
  }

  next = next.filter((c) => c.id !== 'jimeng-4.5');

  const hasSora2Pro = next.some((c) => c.id === 'sora-2-pro');
  if (!hasSora2Pro) {
    const sora2Index = next.findIndex((c) => c.id === 'sora-2');
    const insertIndex =
      sora2Index >= 0
        ? sora2Index + 1
        : next.findIndex((c) => c.type === 'Video' && c.id === 'google-veo3');
    const finalIndex = insertIndex >= 0 ? insertIndex : next.length;
    next.splice(finalIndex, 0, {
      id: 'sora-2-pro',
      provider: 'Sora 2 Pro',
      modelName: 'sora-2-pro',
      type: 'Video',
      durations: ['15s', '25s'],
    });
  }

  const hasGptImage15 = next.some((c) => c.id === 'gpt-image-1.5');
  if (!hasGptImage15) {
    const gptImageIndex = next.findIndex((c) => c.id === 'gpt-image');
    const insertIndex =
      gptImageIndex >= 0
        ? gptImageIndex + 1
        : next.findIndex((c) => c.type === 'Image' && c.id === 'flux-kontext');
    const finalIndex = insertIndex >= 0 ? insertIndex : next.length;
    next.splice(finalIndex, 0, {
      id: 'gpt-image-1.5',
      provider: 'GPT Image 1.5',
      modelName: 'gpt-image-1.5',
      type: 'Image',
    });
  }

  next = next.filter((c) => !DELETED_MODEL_IDS.includes(c.id));

  const hasGrok3 = next.some((c) => c.id === 'grok-3');
  if (!hasGrok3) {
    const firstVideoIndex = next.findIndex((c) => c.type === 'Video');
    const insertIndex = firstVideoIndex >= 0 ? firstVideoIndex : next.length;
    next.splice(insertIndex, 0, {
      id: 'grok-3',
      provider: 'Grok3 Video',
      modelName: 'grok-video-3',
      type: 'Video',
      durations: ['8s', '5s'],
    });
  }

  return next.map((config) => {
    const sanitized = { ...config };
    delete sanitized.key;
    delete sanitized.url;
    delete sanitized.baseUrl;
    delete sanitized.apiKey;
    return sanitized;
  });
};

const getInitialApiConfigs = (): ApiConfig[] => {
  const saved = safeGetItem(API_CONFIGS_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      return normalizeApiConfigs(parsed as ApiConfig[]);
    } catch (e) {
      return normalizeApiConfigs(cloneDefaultApiConfigs() as ApiConfig[]);
    }
  }
  return normalizeApiConfigs(cloneDefaultApiConfigs() as ApiConfig[]);
};

const filterPersistedConfigs = (configs: ApiConfig[] | unknown): ApiConfig[] => {
  if (!Array.isArray(configs)) return [];
  return configs.filter((c) => c.id !== 'jimeng-4.5');
};

export const useApiConfigStore = create<ApiConfigState>()(
  persist(
    (set): ApiConfigState => ({
      apiConfigs: getInitialApiConfigs(),
      apiTesting: null,
      apiStatus: {},
      setApiConfigs: (updater) =>
        set((state) => {
          const next = typeof updater === 'function' ? updater(state.apiConfigs) : updater;
          return { apiConfigs: normalizeApiConfigs(next) };
        }),
      setApiTesting: (updater) =>
        set((state) => ({
          apiTesting: typeof updater === 'function' ? updater(state.apiTesting) : updater,
        })),
      setApiStatus: (updater) =>
        set((state) => ({
          apiStatus: typeof updater === 'function' ? updater(state.apiStatus) : updater,
        })),
      normalizeApiConfigs: () =>
        set((state) => ({ apiConfigs: normalizeApiConfigs(state.apiConfigs) })),
    }),
    {
      name: API_CONFIGS_KEY,
      partialize: (state): Partial<ApiConfigState> => ({
        apiConfigs: filterPersistedConfigs(state.apiConfigs),
      }),
      onRehydrateStorage: () => (state) => {
        if (!state?.apiConfigs) return;
        state.setApiConfigs(normalizeApiConfigs(state.apiConfigs));
      },
    },
  ),
);
