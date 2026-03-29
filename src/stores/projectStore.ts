import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PersistStorage } from 'zustand/middleware';
import {
  CHARACTER_SHEET_PROMPT_TEXT,
  GRID_PROMPT_TEXT,
  MOOD_BOARD_PROMPT_TEXT,
  PROMPT_LIBRARY_KEY,
  STORYBOARD_PROMPT_TEXT,
  UPSCALE_PROMPT_TEXT,
} from '../constants/prompts';

export type PromptLibraryItem = {
  id: string;
  name: string;
  prompt: string;
  [key: string]: unknown;
};

export type PromptLibraryForm = {
  name: string;
  prompt: string;
};

type Updater<T> = T | ((prev: T) => T);

type ProjectStoreState = {
  promptLibrary: PromptLibraryItem[];
  promptLibraryForm: PromptLibraryForm;
  promptLibraryCollapsed: boolean;
  promptLibraryEditorOpen: boolean;
  savedFolderHistory: string[];
  setPromptLibrary: (updater: Updater<PromptLibraryItem[]>) => void;
  setPromptLibraryForm: (updater: Updater<PromptLibraryForm>) => void;
  setPromptLibraryCollapsed: (updater: Updater<boolean>) => void;
  setPromptLibraryEditorOpen: (updater: Updater<boolean>) => void;
  setSavedFolderHistory: (updater: Updater<string[]>) => void;
};

const getInitialPromptLibrary = (): PromptLibraryItem[] => {
  const defaults = [
    { id: 'grid-default', name: '九宫格分镜脚本', prompt: GRID_PROMPT_TEXT },
    { id: 'upscale-default', name: '高清放大', prompt: UPSCALE_PROMPT_TEXT },
    { id: 'moodboard-default', name: '情绪版', prompt: MOOD_BOARD_PROMPT_TEXT },
    { id: 'storyboard-default', name: '【分镜版】', prompt: STORYBOARD_PROMPT_TEXT },
    { id: 'character-sheet-default', name: '【角色板】', prompt: CHARACTER_SHEET_PROMPT_TEXT },
  ];

  try {
    const saved = localStorage.getItem(PROMPT_LIBRARY_KEY);
    const parsed = (saved ? JSON.parse(saved) : []) as PromptLibraryItem[];
    const existingIds = new Set((parsed || []).map((p) => p.id));
    const merged = [...(parsed || [])];
    defaults.forEach((def) => {
      const hasSameName = merged.some((p) => p.name === def.name);
      if (!existingIds.has(def.id) && !hasSameName) merged.unshift(def);
    });
    return merged;
  } catch (e) {
    return defaults;
  }
};

const getInitialSavedFolderHistory = (): string[] => {
  try {
    const saved = localStorage.getItem('paicanvas_saved_folder_history');
    return saved ? JSON.parse(saved) : [];
  } catch (e) {
    return [];
  }
};

const projectStorage = {
  getItem: (): string => {
    const state = {
      promptLibrary: getInitialPromptLibrary(),
      savedFolderHistory: getInitialSavedFolderHistory(),
    };
    return JSON.stringify({ state, version: 0 });
  },
  setItem: (_name: string, value: unknown) => {
    try {
      const rawValue = typeof value === 'string' ? value : JSON.stringify(value);
      const data = JSON.parse(rawValue);
      const state = data?.state || {};
      if (state.promptLibrary !== undefined) {
        localStorage.setItem(PROMPT_LIBRARY_KEY, JSON.stringify(state.promptLibrary));
      }
      if (state.savedFolderHistory !== undefined) {
        localStorage.setItem(
          'paicanvas_saved_folder_history',
          JSON.stringify(state.savedFolderHistory),
        );
      }
    } catch (e) {
      console.warn('保存项目配置失败:', e);
    }
  },
  removeItem: () => {
    try {
      localStorage.removeItem(PROMPT_LIBRARY_KEY);
      localStorage.removeItem('paicanvas_saved_folder_history');
    } catch (e) {
      console.warn('清理项目配置失败:', e);
    }
  },
} as unknown as PersistStorage<ProjectStoreState>;

export const useProjectStore = create<ProjectStoreState>()(
  persist(
    (set): ProjectStoreState => ({
      promptLibrary: getInitialPromptLibrary(),
      promptLibraryForm: { name: '', prompt: '' },
      promptLibraryCollapsed: false,
      promptLibraryEditorOpen: false,
      savedFolderHistory: getInitialSavedFolderHistory(),
      setPromptLibrary: (updater) =>
        set((state) => ({
          promptLibrary: typeof updater === 'function' ? updater(state.promptLibrary) : updater,
        })),
      setPromptLibraryForm: (updater) =>
        set((state) => ({
          promptLibraryForm:
            typeof updater === 'function' ? updater(state.promptLibraryForm) : updater,
        })),
      setPromptLibraryCollapsed: (updater) =>
        set((state) => ({
          promptLibraryCollapsed:
            typeof updater === 'function' ? updater(state.promptLibraryCollapsed) : updater,
        })),
      setPromptLibraryEditorOpen: (updater) =>
        set((state) => ({
          promptLibraryEditorOpen:
            typeof updater === 'function' ? updater(state.promptLibraryEditorOpen) : updater,
        })),
      setSavedFolderHistory: (updater) =>
        set((state) => ({
          savedFolderHistory:
            typeof updater === 'function' ? updater(state.savedFolderHistory) : updater,
        })),
    }),
    {
      name: 'paicanvas_project_store',
      storage: projectStorage,
      partialize: (state): Partial<ProjectStoreState> => ({
        promptLibrary: state.promptLibrary,
        savedFolderHistory: state.savedFolderHistory,
      }),
    },
  ),
);
