import type { RefObject } from 'react';
import { exportProjectViaBackend, importProjectViaBackend } from '../api/projects';
import type { GraphConnection, GraphNode } from '../domains/types/graphTypes';
import type { HistoryItem } from '../domains/types/historyTypes';
import type { ChatSession } from '../stores/chatStore';
import type { CharacterLibraryItem } from '../stores/characterStore';
import { useProjectExport } from './useProjectExport';
import { useProjectImport } from './useProjectImport';

type Updater<T> = T | ((prev: T) => T);

type ViewState = { x: number; y: number; zoom: number };
type ProgressState = { visible: boolean; progress: number; status: string; type?: string };
type SelectionContextMenu = { visible: boolean; x: number; y: number };

type ProjectIOParams = {
  nodes: GraphNode[];
  connections: GraphConnection[];
  history: HistoryItem[];
  chatSessions: ChatSession[];
  characterLibrary: CharacterLibraryItem[];
  projectName: string;
  view: ViewState | null;
  selectedNodeIds: Set<string>;
  selectedNodeId: string | null;
  canvasRef: RefObject<HTMLElement>;
  screenToWorld: (x: number, y: number) => { x: number; y: number };
  setNodes: (updater: Updater<GraphNode[]>) => void;
  setConnections: (updater: Updater<GraphConnection[]>) => void;
  setSelectedNodeIds: (ids: Set<string>) => void;
  setSelectionContextMenu: (value: SelectionContextMenu) => void;
  setHistory: (updater: Updater<HistoryItem[]>) => void;
  setChatSessions: (updater: Updater<ChatSession[]>) => void;
  setCharacterLibrary: (updater: Updater<CharacterLibraryItem[]>) => void;
  setProjectName: (name: string) => void;
  setView: (view: ViewState) => void;
  setProgressState: (updater: Updater<ProgressState>) => void;
  isVideoUrl: (url?: string) => boolean;
};

export const useProjectIO = (params: ProjectIOParams) => {
  const exportHandlers = useProjectExport(params);
  const importHandlers = useProjectImport(params);

  const handleBackendProjectExport = async (
    payload: Parameters<typeof exportProjectViaBackend>[0],
  ) => {
    try {
      return await exportProjectViaBackend(payload);
    } catch {
      return null;
    }
  };

  const handleBackendProjectImport = async (content: string, mode: 'project' | 'workflow') => {
    try {
      return await importProjectViaBackend({ content, mode });
    } catch {
      return null;
    }
  };

  return {
    ...exportHandlers,
    ...importHandlers,
    handleBackendProjectExport,
    handleBackendProjectImport,
  };
};
