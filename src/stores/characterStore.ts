import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PersistStorage } from 'zustand/middleware';

export type CharacterLibraryItem = {
  id: string;
  username?: string;
  name?: string;
  avatar?: string;
  profile_picture_url?: string;
  imageUrl?: string;
  [key: string]: unknown;
};

type Updater<T> = T | ((prev: T) => T);

type CharacterStoreState = {
  characterLibrary: CharacterLibraryItem[];
  createCharacterOpen: boolean;
  createCharacterVideoSourceType: string;
  createCharacterVideoUrl: string;
  createCharacterSelectedTaskId: string;
  createCharacterHistoryDropdownOpen: boolean;
  createCharacterStartSecond: number;
  createCharacterEndSecond: number;
  createCharacterEndpoint: string;
  createCharacterSubmitting: boolean;
  createCharacterVideoError: string | null;
  characterReferenceBarExpanded: Record<string, boolean>;
  setCharacterLibrary: (updater: Updater<CharacterLibraryItem[]>) => void;
  setCreateCharacterOpen: (updater: Updater<boolean>) => void;
  setCreateCharacterVideoSourceType: (updater: Updater<string>) => void;
  setCreateCharacterVideoUrl: (updater: Updater<string>) => void;
  setCreateCharacterSelectedTaskId: (updater: Updater<string>) => void;
  setCreateCharacterHistoryDropdownOpen: (updater: Updater<boolean>) => void;
  setCreateCharacterStartSecond: (updater: Updater<number>) => void;
  setCreateCharacterEndSecond: (updater: Updater<number>) => void;
  setCreateCharacterEndpoint: (updater: Updater<string>) => void;
  setCreateCharacterSubmitting: (updater: Updater<boolean>) => void;
  setCreateCharacterVideoError: (updater: Updater<string | null>) => void;
  setCharacterReferenceBarExpanded: (updater: Updater<Record<string, boolean>>) => void;
};

const getInitialCharacterLibrary = (): CharacterLibraryItem[] => {
  try {
    const saved = localStorage.getItem('paicanvas_characters');
    return saved ? JSON.parse(saved) : [];
  } catch (e) {
    console.error('加载角色库失败:', e);
    return [];
  }
};

const characterStorage = {
  getItem: (): string => {
    const state = {
      characterLibrary: getInitialCharacterLibrary(),
    };
    return JSON.stringify({ state, version: 0 });
  },
  setItem: (_name: string, value: unknown) => {
    try {
      const data = typeof value === 'string' ? JSON.parse(value) : value;
      const state = data && typeof data === 'object' ? data.state || {} : {};
      if (state.characterLibrary !== undefined) {
        localStorage.setItem('paicanvas_characters', JSON.stringify(state.characterLibrary));
      }
    } catch (e) {
      console.warn('保存角色库失败:', e);
    }
  },
  removeItem: () => {
    try {
      localStorage.removeItem('paicanvas_characters');
    } catch (e) {
      console.warn('清理角色库失败:', e);
    }
  },
} as unknown as PersistStorage<CharacterStoreState>;

export const useCharacterStore = create<CharacterStoreState>()(
  persist(
    (set): CharacterStoreState => ({
      characterLibrary: getInitialCharacterLibrary(),
      createCharacterOpen: false,
      createCharacterVideoSourceType: 'url',
      createCharacterVideoUrl: '',
      createCharacterSelectedTaskId: '',
      createCharacterHistoryDropdownOpen: false,
      createCharacterStartSecond: 1,
      createCharacterEndSecond: 3,
      createCharacterEndpoint: '',
      createCharacterSubmitting: false,
      createCharacterVideoError: null,
      characterReferenceBarExpanded: {},
      setCharacterLibrary: (updater) =>
        set((state) => ({
          characterLibrary:
            typeof updater === 'function' ? updater(state.characterLibrary) : updater,
        })),
      setCreateCharacterOpen: (updater) =>
        set((state) => ({
          createCharacterOpen:
            typeof updater === 'function' ? updater(state.createCharacterOpen) : updater,
        })),
      setCreateCharacterVideoSourceType: (updater) =>
        set((state) => ({
          createCharacterVideoSourceType:
            typeof updater === 'function' ? updater(state.createCharacterVideoSourceType) : updater,
        })),
      setCreateCharacterVideoUrl: (updater) =>
        set((state) => ({
          createCharacterVideoUrl:
            typeof updater === 'function' ? updater(state.createCharacterVideoUrl) : updater,
        })),
      setCreateCharacterSelectedTaskId: (updater) =>
        set((state) => ({
          createCharacterSelectedTaskId:
            typeof updater === 'function' ? updater(state.createCharacterSelectedTaskId) : updater,
        })),
      setCreateCharacterHistoryDropdownOpen: (updater) =>
        set((state) => ({
          createCharacterHistoryDropdownOpen:
            typeof updater === 'function'
              ? updater(state.createCharacterHistoryDropdownOpen)
              : updater,
        })),
      setCreateCharacterStartSecond: (updater) =>
        set((state) => ({
          createCharacterStartSecond:
            typeof updater === 'function' ? updater(state.createCharacterStartSecond) : updater,
        })),
      setCreateCharacterEndSecond: (updater) =>
        set((state) => ({
          createCharacterEndSecond:
            typeof updater === 'function' ? updater(state.createCharacterEndSecond) : updater,
        })),
      setCreateCharacterEndpoint: (updater) =>
        set((state) => ({
          createCharacterEndpoint:
            typeof updater === 'function' ? updater(state.createCharacterEndpoint) : updater,
        })),
      setCreateCharacterSubmitting: (updater) =>
        set((state) => ({
          createCharacterSubmitting:
            typeof updater === 'function' ? updater(state.createCharacterSubmitting) : updater,
        })),
      setCreateCharacterVideoError: (updater) =>
        set((state) => ({
          createCharacterVideoError:
            typeof updater === 'function' ? updater(state.createCharacterVideoError) : updater,
        })),
      setCharacterReferenceBarExpanded: (updater) =>
        set((state) => ({
          characterReferenceBarExpanded:
            typeof updater === 'function' ? updater(state.characterReferenceBarExpanded) : updater,
        })),
    }),
    {
      name: 'paicanvas_character_store',
      storage: characterStorage,
      partialize: (state): Partial<CharacterStoreState> => ({
        characterLibrary: state.characterLibrary,
      }),
    },
  ),
);
