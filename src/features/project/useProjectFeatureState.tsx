import { useCallback } from 'react';
import type { MutableRefObject } from 'react';
import { useProjectAutoSave } from '../../hooks/useProjectAutoSave';
import { useHistoryThumbnails } from '../../hooks/useHistoryThumbnails';
import { useProjectIO } from '../../hooks/useProjectIO';
import type { GraphConnection, GraphNode } from '../../domains/types/graphTypes';
import type { HistoryItem } from '../../domains/types/historyTypes';
import type { NodeSettingsUpdate } from '../../nodes/types';
import type { CharacterLibraryItem } from '../../stores/characterStore';
import type { ChatSession } from '../../stores/chatStore';
import type { SplitImageInfo } from '../../services/generation/providers/midjourney';

type NodesUpdater = GraphNode[] | ((prev: GraphNode[]) => GraphNode[]);

type ProjectFeatureStateParams = {
  nodes: GraphNode[];
  connections: GraphConnection[];
  history: HistoryItem[];
  chatSessions: ChatSession[];
  characterLibrary: CharacterLibraryItem[];
  projectName: string;
  view: { x: number; y: number; zoom: number };
  selectedNodeIds: Set<string>;
  selectedNodeId: string | null;
  canvasRef: MutableRefObject<HTMLDivElement | null>;
  screenToWorld: (x: number, y: number) => { x: number; y: number };
  setNodes: (updater: NodesUpdater) => void;
  setConnections: (updater: unknown) => void;
  setSelectedNodeIds: (updater: unknown) => void;
  setSelectionContextMenu: (updater: unknown) => void;
  setHistory: (updater: HistoryItem[] | ((prev: HistoryItem[]) => HistoryItem[])) => void;
  setChatSessions: (updater: ChatSession[] | ((prev: ChatSession[]) => ChatSession[])) => void;
  setCharacterLibrary: (
    updater: CharacterLibraryItem[] | ((prev: CharacterLibraryItem[]) => CharacterLibraryItem[]),
  ) => void;
  setProjectName: (value: string) => void;
  setView: (updater: { x: number; y: number; zoom: number }) => void;
  setProgressState: (updater: unknown) => void;
  historyPerformanceMode: string;
  savedFolderHistory: string[];
  setSavedFolderHistory: (updater: string[] | ((prev: string[]) => string[])) => void;
  updateNodeSettings: (nodeId: string, updates: NodeSettingsUpdate) => void;
  getConnectedInputImages: (nodeId: string) => string[];
  isVideoUrl: (url?: string) => boolean;
  splitMidjourneyImage: (url: string, ratio?: string) => Promise<SplitImageInfo[]>;
};

export const useProjectFeatureState = ({
  nodes,
  connections,
  history,
  chatSessions,
  characterLibrary,
  projectName,
  view,
  selectedNodeIds,
  selectedNodeId,
  canvasRef,
  screenToWorld,
  setNodes,
  setConnections,
  setSelectedNodeIds,
  setSelectionContextMenu,
  setHistory,
  setChatSessions,
  setCharacterLibrary,
  setProjectName,
  setView,
  setProgressState,
  historyPerformanceMode,
  savedFolderHistory,
  setSavedFolderHistory,
  updateNodeSettings,
  getConnectedInputImages,
  isVideoUrl,
  splitMidjourneyImage,
}: ProjectFeatureStateParams) => {
  useHistoryThumbnails({
    historyPerformanceMode,
    history,
    setHistory,
  });

  useProjectAutoSave({
    nodes,
    getConnectedInputImages,
    updateNodeSettings,
    isVideoUrl,
    history,
    setHistory,
    splitMidjourneyImage,
  });

  const { handleSaveProject, handleLoadProject, handleImportWorkflow, handleSaveSelectedWorkflow } =
    useProjectIO({
      nodes,
      connections,
      history,
      chatSessions,
      characterLibrary,
      projectName,
      view,
      selectedNodeIds,
      selectedNodeId,
      canvasRef,
      screenToWorld,
      setNodes,
      setConnections,
      setSelectedNodeIds,
      setSelectionContextMenu,
      setHistory,
      setChatSessions,
      setCharacterLibrary,
      setProjectName,
      setView,
      setProgressState,
      isVideoUrl,
    });

  const addFolderToHistory = useCallback(
    (folder: string) => {
      if (!folder || folder.trim() === '') return;
      setSavedFolderHistory((prev) => {
        const filtered = prev.filter((f) => f !== folder);
        return [folder, ...filtered].slice(0, 10);
      });
    },
    [setSavedFolderHistory],
  );

  return {
    handleSaveProject,
    handleLoadProject,
    handleImportWorkflow,
    handleSaveSelectedWorkflow,
    addFolderToHistory,
    savedFolderHistory,
  };
};
