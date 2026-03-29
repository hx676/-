import type { MutableRefObject, RefObject } from 'react';
import type { GraphConnection, GraphNode } from '../domains/types/graphTypes';
import type { Viewport } from '@xyflow/react';
import { useCopyPasteShortcuts } from './useCopyPasteShortcuts';
import { useDeleteShortcut } from './useDeleteShortcut';
import { usePreventCtrlZoom } from './usePreventCtrlZoom';

type Updater<T> = T | ((prev: T) => T);

type CopiedNodes = {
  nodes: GraphNode[];
  connections: GraphConnection[];
  timestamp: number;
};

type UseKeyboardShortcutsParams = {
  deleteNode: (nodeId: string) => void;
  selectedNodeIdRef: MutableRefObject<string | null>;
  selectedNodeIdsRef: MutableRefObject<Set<string>>;
  selectedEdgeIdsRef?: MutableRefObject<Set<string>>;
  setSelectedNodeId: (id: string | null) => void;
  setSelectedNodeIds: (updater: Updater<Set<string>>) => void;
  setSelectedEdgeIds?: (updater: Updater<Set<string>>) => void;
  nodesRef: MutableRefObject<GraphNode[]>;
  connectionsRef: MutableRefObject<GraphConnection[]>;
  canvasRef: RefObject<HTMLDivElement>;
  view: Viewport;
  setNodes: (updater: Updater<GraphNode[]>) => void;
  setConnections: (updater: Updater<GraphConnection[]>) => void;
  handleVideoFileUpload: (nodeId: string, file?: File | null) => void;
  getImageDimensions: (url: string) => Promise<{ w: number; h: number }>;
  copiedNodesRef: MutableRefObject<CopiedNodes | null>;
  mousePosRef?: MutableRefObject<{ x: number; y: number } | null>;
};

export const useKeyboardShortcuts = ({
  deleteNode,
  selectedNodeIdRef,
  selectedNodeIdsRef,
  selectedEdgeIdsRef,
  setSelectedNodeId,
  setSelectedNodeIds,
  setSelectedEdgeIds,
  nodesRef,
  connectionsRef,
  canvasRef,
  view,
  setNodes,
  setConnections,
  handleVideoFileUpload,
  getImageDimensions,
  copiedNodesRef,
  mousePosRef,
}: UseKeyboardShortcutsParams) => {
  useDeleteShortcut({
    deleteNode,
    selectedNodeIdRef,
    selectedNodeIdsRef,
    selectedEdgeIdsRef,
    setSelectedNodeId,
    setSelectedNodeIds,
    setSelectedEdgeIds,
    setConnections,
  });

  useCopyPasteShortcuts({
    selectedNodeIdRef,
    selectedNodeIdsRef,
    nodesRef,
    connectionsRef,
    canvasRef,
    view,
    setNodes,
    setConnections,
    setSelectedNodeId,
    setSelectedNodeIds,
    handleVideoFileUpload,
    getImageDimensions,
    copiedNodesRef,
    mousePosRef,
  });

  usePreventCtrlZoom();
};
