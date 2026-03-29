import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PersistStorage } from 'zustand/middleware';

const THEME_KEY = 'paicanvas_theme';
const PERFORMANCE_MODE_KEY = 'paicanvas_performance_mode';
const JIMENG_LOCAL_FILE_KEY = 'paicanvas_jimeng_use_local_file';
const PROJECT_NAME_KEY = 'paicanvas_project_name';
const EDGE_LINE_STYLE_KEY = 'paicanvas_edge_line_style';

type ThemeMode = 'dark' | 'light' | string;
export type EdgeLineStyle = 'curve' | 'polyline' | 'orthogonal';
type Updater<T> = T | ((prev: T) => T);

type SettingsState = {
  theme: ThemeMode;
  isPerformanceMode: boolean;
  jimengUseLocalFile: boolean;
  projectName: string;
  edgeLineStyle: EdgeLineStyle;
  setTheme: (updater: Updater<ThemeMode>) => void;
  setPerformanceMode: (updater: Updater<boolean>) => void;
  setJimengUseLocalFile: (updater: Updater<boolean>) => void;
  setProjectName: (updater: Updater<string>) => void;
  setEdgeLineStyle: (updater: Updater<EdgeLineStyle>) => void;
};

const getInitialTheme = (): ThemeMode => {
  try {
    return localStorage.getItem(THEME_KEY) || 'dark';
  } catch (e) {
    return 'dark';
  }
};

const getInitialPerformanceMode = (): boolean => {
  try {
    const saved = localStorage.getItem(PERFORMANCE_MODE_KEY);
    if (saved === null) return false;
    return saved === 'true';
  } catch (e) {
    return false;
  }
};

const getInitialJimengLocalFile = (): boolean => {
  try {
    const saved = localStorage.getItem(JIMENG_LOCAL_FILE_KEY);
    return saved !== null ? saved === 'true' : true;
  } catch (e) {
    return true;
  }
};

const getInitialProjectName = (): string => {
  try {
    const saved = localStorage.getItem(PROJECT_NAME_KEY);
    return saved || '未命名项目';
  } catch (e) {
    return '未命名项目';
  }
};

const getInitialEdgeLineStyle = (): EdgeLineStyle => {
  try {
    const saved = localStorage.getItem(EDGE_LINE_STYLE_KEY);
    return saved === 'polyline' || saved === 'orthogonal' || saved === 'curve' ? saved : 'curve';
  } catch (e) {
    return 'curve';
  }
};

const settingsStorage = {
  getItem: (): string => {
    const state = {
      theme: getInitialTheme(),
      isPerformanceMode: getInitialPerformanceMode(),
      jimengUseLocalFile: getInitialJimengLocalFile(),
      projectName: getInitialProjectName(),
      edgeLineStyle: getInitialEdgeLineStyle(),
    };
    return JSON.stringify({ state, version: 0 });
  },
  setItem: (_name: string, value: unknown) => {
    try {
      const rawValue = typeof value === 'string' ? value : JSON.stringify(value);
      const data = JSON.parse(rawValue);
      const state = data?.state || {};
      if (state.theme !== undefined) localStorage.setItem(THEME_KEY, state.theme);
      if (state.isPerformanceMode !== undefined)
        localStorage.setItem(PERFORMANCE_MODE_KEY, String(state.isPerformanceMode));
      if (state.jimengUseLocalFile !== undefined)
        localStorage.setItem(JIMENG_LOCAL_FILE_KEY, String(state.jimengUseLocalFile));
      if (state.projectName !== undefined)
        localStorage.setItem(PROJECT_NAME_KEY, state.projectName);
      if (state.edgeLineStyle !== undefined)
        localStorage.setItem(EDGE_LINE_STYLE_KEY, state.edgeLineStyle);
    } catch (e) {
      console.warn('保存设置失败:', e);
    }
  },
  removeItem: () => {
    try {
      localStorage.removeItem(THEME_KEY);
      localStorage.removeItem(PERFORMANCE_MODE_KEY);
      localStorage.removeItem(JIMENG_LOCAL_FILE_KEY);
      localStorage.removeItem(PROJECT_NAME_KEY);
      localStorage.removeItem(EDGE_LINE_STYLE_KEY);
    } catch (e) {
      console.warn('清理设置失败:', e);
    }
  },
} as unknown as PersistStorage<SettingsState>;

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set): SettingsState => ({
      theme: getInitialTheme(),
      isPerformanceMode: getInitialPerformanceMode(),
      jimengUseLocalFile: getInitialJimengLocalFile(),
      projectName: getInitialProjectName(),
      edgeLineStyle: getInitialEdgeLineStyle(),
      setTheme: (updater) =>
        set((state) => ({ theme: typeof updater === 'function' ? updater(state.theme) : updater })),
      setPerformanceMode: (updater) =>
        set((state) => ({
          isPerformanceMode:
            typeof updater === 'function' ? updater(state.isPerformanceMode) : updater,
        })),
      setJimengUseLocalFile: (updater) =>
        set((state) => ({
          jimengUseLocalFile:
            typeof updater === 'function' ? updater(state.jimengUseLocalFile) : updater,
        })),
      setProjectName: (updater) =>
        set((state) => ({
          projectName: typeof updater === 'function' ? updater(state.projectName) : updater,
        })),
      setEdgeLineStyle: (updater) =>
        set((state) => ({
          edgeLineStyle: typeof updater === 'function' ? updater(state.edgeLineStyle) : updater,
        })),
    }),
    {
      name: 'paicanvas_settings',
      storage: settingsStorage,
      partialize: (state): Partial<SettingsState> => ({
        theme: state.theme,
        isPerformanceMode: state.isPerformanceMode,
        jimengUseLocalFile: state.jimengUseLocalFile,
        projectName: state.projectName,
        edgeLineStyle: state.edgeLineStyle,
      }),
    },
  ),
);
