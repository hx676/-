import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PersistStorage } from 'zustand/middleware';
import { debounce } from '../utils/debounce';
import type { HistoryItem } from '../domains/types/historyTypes';

type Updater<T> = T | ((prev: T) => T);

type HistoryState = {
  history: HistoryItem[];
  historyOpen: boolean;
  historyPerformanceMode: string;
  batchSelectedIds: Set<string>;
  setHistory: (updater: Updater<HistoryItem[]>) => void;
  setHistoryOpen: (updater: Updater<boolean>) => void;
  setHistoryPerformanceMode: (updater: Updater<string>) => void;
  setBatchSelectedIds: (updater: Updater<Set<string>>) => void;
};

const HISTORY_KEY = 'paicanvas_history';
const HISTORY_PERFORMANCE_KEY = 'paicanvas_history_performance_mode';
const MAX_RUNTIME_HISTORY_ITEMS = 240;
const MAX_THUMBNAIL_HISTORY_ITEMS = 80;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const sanitizeRuntimeHistory = (history: HistoryItem[]): HistoryItem[] =>
  history.slice(0, MAX_RUNTIME_HISTORY_ITEMS).map((item, index) => {
    const nextItem: HistoryItem = { ...item };
    delete (nextItem as HistoryItem & { sourceNode?: unknown }).sourceNode;
    if (index >= MAX_THUMBNAIL_HISTORY_ITEMS) {
      nextItem.thumbnailUrl = null;
      nextItem.mjThumbnails = undefined;
    }
    return nextItem;
  });

const getInitialHistory = (): HistoryItem[] => {
  try {
    const saved = localStorage.getItem(HISTORY_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];

    const seenIds = new Set<string>();

    // 检查是否有需要重新切割的 Midjourney 图片 + 修复历史数据里可能存在的重复/非字符串 id
    return sanitizeRuntimeHistory(
      parsed
        .map((raw: unknown, index: number): HistoryItem | null => {
          if (!isRecord(raw)) return null;
          const item = raw as HistoryItem;

          let id: string | null = null;
          if (typeof (item as any).id === 'string' && (item as any).id.trim().length > 0) {
            id = (item as any).id;
          } else if (typeof (item as any).id === 'number' && Number.isFinite((item as any).id)) {
            id = String((item as any).id);
          }

          if (!id) {
            id = `hist-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`;
          } else if (seenIds.has(id)) {
            id = `${id}-${index}-${Math.random().toString(36).slice(2, 5)}`;
          }
          seenIds.add(id);

          let nextItem: HistoryItem = item;
          if (item.mjNeedsSplit && item.mjOriginalUrl && item.apiConfig?.modelId?.includes('mj')) {
            nextItem = { ...item, url: item.mjOriginalUrl, mjImages: null, mjNeedsSplit: true };
          }

          if (nextItem.id !== id) {
            nextItem = { ...nextItem, id };
          }

          return nextItem;
        })
        .filter(Boolean) as HistoryItem[],
    );
  } catch (e) {
    console.error('加载历史记录失败:', e);
    return [];
  }
};

const getInitialPerformanceMode = () => {
  try {
    const saved = localStorage.getItem(HISTORY_PERFORMANCE_KEY);
    // 兼容旧版本布尔值
    if (saved === 'true') return 'normal';
    if (saved === 'false') return 'off';
    return saved || 'normal';
  } catch (e) {
    return 'normal';
  }
};

const buildHistoryForStorage = (history: HistoryItem[]) =>
  sanitizeRuntimeHistory(history).map((item) => {
    const saved = { ...item };
    // 如果是Midjourney切割后的图片，只保存标记和原图URL，不保存完整的base64数组
    if (item.mjImages && item.mjImages.length === 4) {
      saved.mjImages = null;
      saved.mjNeedsSplit = true;
      saved.mjOriginalUrl = item.mjOriginalUrl || item.url;
    }
    // 如果URL是data URL且太长，只保存前100个字符作为标记
    if (item.url && item.url.startsWith('data:') && item.url.length > 5000) {
      saved.url = item.url.substring(0, 100) + '...';
    }
    delete saved.mjImageInfo;
    delete (saved as HistoryItem & { sourceNode?: unknown }).sourceNode;
    delete saved.thumbnailUrl;
    delete saved.mjThumbnails;
    return saved;
  });

const persistHistory = (history: HistoryItem[]) => {
  try {
    const historyToSave = buildHistoryForStorage(history);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(historyToSave));
  } catch (e) {
    console.error('保存历史记录失败（可能超出存储配额）:', e);
    try {
      const reduced = history.map((item) => ({
        id: item.id,
        type: item.type,
        url: item.url,
        prompt: item.prompt?.substring(0, 200) || '',
        time: item.time,
        status: item.status,
        modelName: item.modelName,
        width: item.width,
        height: item.height,
        ratio: item.ratio,
        mjImages: item.mjImages,
        selectedMjImageIndex: item.selectedMjImageIndex,
        mjRatio: item.mjRatio,
        mjNeedsSplit: item.mjNeedsSplit,
        mjImageInfo: item.mjImageInfo,
      }));
      localStorage.setItem(HISTORY_KEY, JSON.stringify(reduced));
    } catch (e2) {
      console.error('减少数据后保存也失败:', e2);
      try {
        const minimal = history.map((item) => ({
          id: item.id,
          type: item.type,
          url: item.url,
          prompt: item.prompt?.substring(0, 100) || '',
          time: item.time,
          status: item.status,
          modelName: item.modelName,
        }));
        localStorage.setItem(HISTORY_KEY, JSON.stringify(minimal));
      } catch (e3) {
        console.error('最小化保存也失败:', e3);
      }
    }
  }
};

const debouncedPersistHistory = debounce((history: HistoryItem[]) => {
  persistHistory(history);
}, 1000);

const historyStorage = {
  getItem: (): string => {
    const state = {
      history: getInitialHistory(),
      historyPerformanceMode: getInitialPerformanceMode(),
    };
    return JSON.stringify({ state, version: 0 });
  },
  setItem: (_name: string, value: unknown) => {
    try {
      const rawValue = typeof value === 'string' ? value : JSON.stringify(value);
      const data = JSON.parse(rawValue);
      const state = data?.state || {};
      if (state.history !== undefined) debouncedPersistHistory(state.history);
      if (state.historyPerformanceMode !== undefined) {
        localStorage.setItem(HISTORY_PERFORMANCE_KEY, String(state.historyPerformanceMode));
      }
    } catch (e) {
      console.warn('保存历史设置失败:', e);
    }
  },
  removeItem: () => {
    try {
      localStorage.removeItem(HISTORY_KEY);
      localStorage.removeItem(HISTORY_PERFORMANCE_KEY);
    } catch (e) {
      console.warn('清理历史设置失败:', e);
    }
  },
} as unknown as PersistStorage<HistoryState>;

export const useHistoryStore = create<HistoryState>()(
  persist(
    (set): HistoryState => ({
      history: getInitialHistory(),
      historyOpen: false,
      historyPerformanceMode: getInitialPerformanceMode(),
      batchSelectedIds: new Set(),
      setHistory: (updater) =>
        set((state) => {
          const rawNextHistory = typeof updater === 'function' ? updater(state.history) : updater;
          const nextHistory = sanitizeRuntimeHistory(rawNextHistory);
          // 双保险：立即安排持久化，避免刷新前未落盘
          debouncedPersistHistory(nextHistory);
          return { history: nextHistory };
        }),
      setHistoryOpen: (updater) =>
        set((state) => ({
          historyOpen: typeof updater === 'function' ? updater(state.historyOpen) : updater,
        })),
      setHistoryPerformanceMode: (updater) =>
        set((state) => ({
          historyPerformanceMode:
            typeof updater === 'function' ? updater(state.historyPerformanceMode) : updater,
        })),
      setBatchSelectedIds: (updater) =>
        set((state) => ({
          batchSelectedIds:
            typeof updater === 'function' ? updater(state.batchSelectedIds) : updater,
        })),
    }),
    {
      name: 'paicanvas_history_store',
      storage: historyStorage,
      partialize: (state): Partial<HistoryState> => ({
        history: state.history,
        historyPerformanceMode: state.historyPerformanceMode,
      }),
    },
  ),
);
