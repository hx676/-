import { create } from 'zustand';
import type { HistoryItem } from '../domains/types/historyTypes';

type Updater<T> = T | ((prev: T) => T);

export type ProgressState = {
  visible: boolean;
  progress: number;
  status: string;
  type: string;
};

export type ContextMenuState = {
  x: number;
  y: number;
  worldX?: number;
  worldY?: number;
  visible: boolean;
  sourceNodeId?: string;
  targetNodeId?: string;
  inputType?: string;
};

export type HistoryContextMenuState = {
  visible: boolean;
  x: number;
  y: number;
  worldX?: number;
  worldY?: number;
  item: HistoryItem | null;
};

export type ActiveShotState = {
  nodeId: string | null;
  shotId: string | null;
};

export type FrameContextMenuState = {
  visible: boolean;
  x: number;
  y: number;
  nodeId: string | null;
  frame: Record<string, unknown> | null;
};

export type PreviewContextMenuItem = Omit<Partial<HistoryItem>, 'url'> & {
  url: string;
};

export type PreviewContextMenuState = {
  visible: boolean;
  x: number;
  y: number;
  item: PreviewContextMenuItem | null;
};

export type InputImageContextMenuState = {
  visible: boolean;
  x: number;
  y: number;
  nodeId: string | null;
};

export type SelectionContextMenuState = {
  visible: boolean;
  x: number;
  y: number;
};

export type NodePickerState = {
  visible: boolean;
  x: number;
  y: number;
  worldX?: number;
  worldY?: number;
  sourceNodeId?: string;
  targetNodeId?: string;
  inputType?: string;
};

export type ActiveDropdownState = { nodeId: string; type: string } | null;

type UiState = {
  isEditingProjectName: boolean;
  progressState: ProgressState;
  lightboxItem: HistoryItem | null;
  contextMenu: ContextMenuState;
  historyContextMenu: HistoryContextMenuState;
  activeShot: ActiveShotState;
  frameContextMenu: FrameContextMenuState;
  previewContextMenu: PreviewContextMenuState;
  inputImageContextMenu: InputImageContextMenuState;
  selectionContextMenu: SelectionContextMenuState;
  nodePicker: NodePickerState;
  settingsOpen: boolean;
  charactersOpen: boolean;
  batchModalOpen: boolean;
  activeTool: string;
  activeDropdown: ActiveDropdownState;
  isResizingChat: boolean;
  setIsEditingProjectName: (updater: Updater<boolean>) => void;
  setProgressState: (updater: Updater<ProgressState>) => void;
  setLightboxItem: (updater: Updater<HistoryItem | null>) => void;
  setContextMenu: (updater: Updater<ContextMenuState>) => void;
  setHistoryContextMenu: (updater: Updater<HistoryContextMenuState>) => void;
  setActiveShot: (updater: Updater<ActiveShotState>) => void;
  setFrameContextMenu: (updater: Updater<FrameContextMenuState>) => void;
  setPreviewContextMenu: (updater: Updater<PreviewContextMenuState>) => void;
  setInputImageContextMenu: (updater: Updater<InputImageContextMenuState>) => void;
  setSelectionContextMenu: (updater: Updater<SelectionContextMenuState>) => void;
  setNodePicker: (updater: Updater<NodePickerState>) => void;
  setSettingsOpen: (updater: Updater<boolean>) => void;
  setCharactersOpen: (updater: Updater<boolean>) => void;
  setBatchModalOpen: (updater: Updater<boolean>) => void;
  setActiveTool: (updater: Updater<string>) => void;
  setActiveDropdown: (updater: Updater<ActiveDropdownState>) => void;
  setIsResizingChat: (updater: Updater<boolean>) => void;
};

export const useUiStateStore = create<UiState>((set) => ({
  isEditingProjectName: false,
  progressState: { visible: false, progress: 0, status: '', type: 'import' },
  lightboxItem: null,
  contextMenu: { x: 0, y: 0, worldX: 0, worldY: 0, visible: false },
  historyContextMenu: { visible: false, x: 0, y: 0, worldX: 0, worldY: 0, item: null },
  activeShot: { nodeId: null, shotId: null },
  frameContextMenu: { visible: false, x: 0, y: 0, nodeId: null, frame: null },
  previewContextMenu: { visible: false, x: 0, y: 0, item: null },
  inputImageContextMenu: { visible: false, x: 0, y: 0, nodeId: null },
  selectionContextMenu: { visible: false, x: 0, y: 0 },
  nodePicker: { visible: false, x: 0, y: 0, worldX: 0, worldY: 0 },
  settingsOpen: false,
  charactersOpen: false,
  batchModalOpen: false,
  activeTool: 'select',
  activeDropdown: null,
  isResizingChat: false,
  setIsEditingProjectName: (updater) =>
    set((state) => ({
      isEditingProjectName:
        typeof updater === 'function' ? updater(state.isEditingProjectName) : updater,
    })),
  setProgressState: (updater) =>
    set((state) => ({
      progressState: typeof updater === 'function' ? updater(state.progressState) : updater,
    })),
  setLightboxItem: (updater) =>
    set((state) => ({
      lightboxItem: typeof updater === 'function' ? updater(state.lightboxItem) : updater,
    })),
  setContextMenu: (updater) =>
    set((state) => ({
      contextMenu: typeof updater === 'function' ? updater(state.contextMenu) : updater,
    })),
  setHistoryContextMenu: (updater) =>
    set((state) => ({
      historyContextMenu:
        typeof updater === 'function' ? updater(state.historyContextMenu) : updater,
    })),
  setActiveShot: (updater) =>
    set((state) => ({
      activeShot: typeof updater === 'function' ? updater(state.activeShot) : updater,
    })),
  setFrameContextMenu: (updater) =>
    set((state) => ({
      frameContextMenu: typeof updater === 'function' ? updater(state.frameContextMenu) : updater,
    })),
  setPreviewContextMenu: (updater) =>
    set((state) => ({
      previewContextMenu:
        typeof updater === 'function' ? updater(state.previewContextMenu) : updater,
    })),
  setInputImageContextMenu: (updater) =>
    set((state) => ({
      inputImageContextMenu:
        typeof updater === 'function' ? updater(state.inputImageContextMenu) : updater,
    })),
  setSelectionContextMenu: (updater) =>
    set((state) => ({
      selectionContextMenu:
        typeof updater === 'function' ? updater(state.selectionContextMenu) : updater,
    })),
  setNodePicker: (updater) =>
    set((state) => ({
      nodePicker: typeof updater === 'function' ? updater(state.nodePicker) : updater,
    })),
  setSettingsOpen: (updater) =>
    set((state) => ({
      settingsOpen: typeof updater === 'function' ? updater(state.settingsOpen) : updater,
    })),
  setCharactersOpen: (updater) =>
    set((state) => ({
      charactersOpen: typeof updater === 'function' ? updater(state.charactersOpen) : updater,
    })),
  setBatchModalOpen: (updater) =>
    set((state) => ({
      batchModalOpen: typeof updater === 'function' ? updater(state.batchModalOpen) : updater,
    })),
  setActiveTool: (updater) =>
    set((state) => ({
      activeTool: typeof updater === 'function' ? updater(state.activeTool) : updater,
    })),
  setActiveDropdown: (updater) =>
    set((state) => ({
      activeDropdown: typeof updater === 'function' ? updater(state.activeDropdown) : updater,
    })),
  setIsResizingChat: (updater) =>
    set((state) => ({
      isResizingChat: typeof updater === 'function' ? updater(state.isResizingChat) : updater,
    })),
}));
