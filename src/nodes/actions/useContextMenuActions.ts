import type { MutableRefObject } from 'react';
import type { GraphNode } from '../../domains/types/graphTypes';
import type { NodeSettingsUpdate } from '../types';
import type {
  FrameContextMenuState,
  HistoryContextMenuState,
  InputImageContextMenuState,
  PreviewContextMenuState,
  SelectionContextMenuState,
} from '../../stores/uiStateStore';
import type { ChatFile } from '../../stores/chatStore';
import { useFrameContextMenuActions } from './useFrameContextMenuActions';
import { useHistoryContextMenuActions } from './useHistoryContextMenuActions';
import { useInputImageContextMenuActions } from './useInputImageContextMenuActions';
import { usePreviewContextMenuActions } from './usePreviewContextMenuActions';
import { useSelectionContextMenuActions } from './useSelectionContextMenuActions';

type Updater<T> = T | ((prev: T) => T);
type NodeAction = (...args: unknown[]) => void;

type NodeRuntime = {
  setNodes: (updater: Updater<GraphNode[]>) => void;
  addNode?: NodeAction;
  updateNodeSettings?: (nodeId: string, updates: NodeSettingsUpdate) => void;
};

type UseContextMenuActionsParams = {
  screenToWorld: (x: number, y: number) => { x: number; y: number };
  nodesMap: Map<string, GraphNode>;
  selectedNodeId: string | null;
  selectedNodeIdRef: MutableRefObject<string | null>;
  selectedNodeIdsRef: MutableRefObject<Set<string>>;
  historyContextMenu: HistoryContextMenuState;
  previewContextMenu: PreviewContextMenuState;
  inputImageContextMenu: InputImageContextMenuState;
  frameContextMenu: FrameContextMenuState;
  setHistoryContextMenu: (updater: Updater<HistoryContextMenuState>) => void;
  setPreviewContextMenu: (updater: Updater<PreviewContextMenuState>) => void;
  setInputImageContextMenu: (updater: Updater<InputImageContextMenuState>) => void;
  setFrameContextMenu: (updater: Updater<FrameContextMenuState>) => void;
  setSelectionContextMenu: (updater: Updater<SelectionContextMenuState>) => void;
  nodeRuntime: NodeRuntime;
  setChatFiles: (updater: Updater<ChatFile[]>) => void;
  setIsChatOpen: (value: boolean) => void;
  isVideoUrl: (url?: string) => boolean;
  getImageDimensions: (url: string) => Promise<{ w: number; h: number }>;
};

export const useContextMenuActions = ({
  screenToWorld,
  nodesMap,
  selectedNodeId,
  selectedNodeIdRef,
  selectedNodeIdsRef,
  historyContextMenu,
  previewContextMenu,
  inputImageContextMenu,
  frameContextMenu,
  setHistoryContextMenu,
  setPreviewContextMenu,
  setInputImageContextMenu,
  setFrameContextMenu,
  setSelectionContextMenu,
  nodeRuntime,
  setChatFiles,
  setIsChatOpen,
  isVideoUrl,
  getImageDimensions,
}: UseContextMenuActionsParams) => {
  const { handleCanvasContextMenu } = useSelectionContextMenuActions({
    selectedNodeId,
    selectedNodeIdsRef,
    setSelectionContextMenu,
  });

  const frameActions = useFrameContextMenuActions({
    screenToWorld,
    nodesMap,
    selectedNodeId,
    selectedNodeIdRef,
    selectedNodeIdsRef,
    frameContextMenu,
    setFrameContextMenu,
    nodeRuntime,
    setChatFiles,
    setIsChatOpen,
    getImageDimensions,
  });

  const historyActions = useHistoryContextMenuActions({
    screenToWorld,
    nodesMap,
    selectedNodeId,
    historyContextMenu,
    setHistoryContextMenu,
    nodeRuntime,
    setChatFiles,
    setIsChatOpen,
    isVideoUrl,
    getImageDimensions,
  });

  const previewActions = usePreviewContextMenuActions({
    screenToWorld,
    previewContextMenu,
    setPreviewContextMenu,
    nodeRuntime,
    setChatFiles,
    setIsChatOpen,
    getImageDimensions,
  });

  const inputActions = useInputImageContextMenuActions({
    nodesMap,
    inputImageContextMenu,
    setInputImageContextMenu,
    setChatFiles,
    setIsChatOpen,
    isVideoUrl,
  });

  return {
    handleCanvasContextMenu,
    ...frameActions,
    ...historyActions,
    ...previewActions,
    ...inputActions,
  };
};
