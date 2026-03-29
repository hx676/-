import type { GraphConnection, GraphNode } from '../types/graphTypes';
import type { NodeSettingsUpdate, NodeType } from '../types/nodeTypes';

type Updater<T> = T | ((prev: T) => T);

type NodesUpdater = Updater<GraphNode[]>;
type ConnectionsUpdater = Updater<GraphConnection[]>;

type NodeRuntimeDeps = {
  addNode: (
    type: NodeType,
    worldX: number,
    worldY: number,
    sourceId?: string,
    initialContent?: string,
    initialDimensions?: { w: number; h: number } | null,
    targetId?: string,
    inputType?: string,
  ) => void;
  setNodes: (updater: NodesUpdater) => void;
  setConnections: (updater: ConnectionsUpdater) => void;
  updateNodeSettings: (nodeId: string, updates: NodeSettingsUpdate) => void;
  deleteNode: (id: string) => void;
  connectNodes: (from: string, to: string, inputType?: string) => void;
  disconnectConnection: (connectionId: string) => void;
  setSelection: (nextSet: Set<string>, nextActiveId: string | null) => void;
  startGeneration: (
    prompt: string,
    type: 'image' | 'video' | string,
    sourceImages?: string[] | string | null,
    nodeId?: string,
    options?: Record<string, unknown>,
  ) => Promise<unknown> | void;
  updatePreviewFromTask: (
    taskId: string,
    url: string | null,
    contentType?: string,
    sourceNodeIdOverride?: string | null,
    mjImages?: string[] | null,
  ) => void;
  updateShot: (nodeId: string, shotId: string, updates: Record<string, unknown>) => void;
  applyStoryboardResult?: (payload: Record<string, unknown>) => boolean;
  markStoryboardFailed?: (payload: { taskId: string }) => boolean;
};

export const createNodeRuntime = ({
  addNode,
  setNodes,
  setConnections,
  updateNodeSettings,
  deleteNode,
  connectNodes,
  disconnectConnection,
  setSelection,
  startGeneration,
  updatePreviewFromTask,
  updateShot,
  applyStoryboardResult,
  markStoryboardFailed,
}: NodeRuntimeDeps) => ({
  addNode,
  setNodes,
  setConnections,
  updateNode: updateNodeSettings,
  updateNodeSettings,
  deleteNode,
  connect: connectNodes,
  disconnect: disconnectConnection,
  setSelection,
  startGeneration,
  cancelTask: () => false,
  applyPreview: updatePreviewFromTask,
  applyStoryboardResult,
  markStoryboardFailed,
  updateShot,
});
