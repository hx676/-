import { useEffect, useMemo } from 'react';
import type { MutableRefObject } from 'react';
import { createNodeRuntime } from '../../domains/graph/nodeRuntime';
import { usePromptLibraryActions } from '../usePromptLibraryActions';
import { useGridPromptActions } from '../useGridPromptActions';
import { useGridImageActions } from '../useGridImageActions';
import { useAutoArrangeNodes } from '../useAutoArrangeNodes';
import type { GraphConnection, GraphNode } from '../../domains/types/graphTypes';
import type { NodeSettingsUpdate } from '../../nodes/types';
import type { PromptLibraryForm } from '../../stores/projectStore';

type NodesUpdater = GraphNode[] | ((prev: GraphNode[]) => GraphNode[]);
type ConnectionsUpdater = GraphConnection[] | ((prev: GraphConnection[]) => GraphConnection[]);

type GraphRuntimeBindingsParams = {
  addNode: (...args: unknown[]) => void;
  setNodes: (updater: NodesUpdater) => void;
  setConnections: (updater: ConnectionsUpdater) => void;
  updateNodeSettings: (nodeId: string, updates: NodeSettingsUpdate) => void;
  deleteNode: (id: string) => void;
  connectNodes: (from: string, to: string, inputType?: string) => void;
  disconnectConnection: (connectionId: string) => void;
  setSelection: (nextSet: Set<string>, nextActiveId: string | null) => void;
  startGeneration: (...args: unknown[]) => void;
  updatePreviewFromTask: (...args: unknown[]) => void;
  updateShot: (...args: unknown[]) => void;
  previewSync: {
    applyStoryboardResult?: (payload: Record<string, unknown>) => boolean;
    markStoryboardFailed?: (payload: { taskId: string }) => boolean;
  } | null;
  promptLibraryForm: PromptLibraryForm;
  setPromptLibrary: (updater: unknown) => void;
  setPromptLibraryForm: (updater: unknown) => void;
  selectedNodeIdRef: MutableRefObject<string | null>;
  selectedNodeIdsRef: MutableRefObject<Set<string>>;
  nodesRef: MutableRefObject<GraphNode[]>;
  connectionsRef: MutableRefObject<GraphConnection[]>;
  screenToWorld: (x: number, y: number) => { x: number; y: number };
  getConnectedInputImages: (nodeId: string) => string[];
  getConnectedVideoInputNode: (nodeId: string) => GraphNode | null;
  getConnectedVideoAnalyzeNode: (nodeId: string) => GraphNode | null;
  getConnectedTextNodes: (nodeId: string) => string[];
  getOutputConnections: (nodeId: string) => GraphConnection[];
  getConnectedImageForInput: (nodeId: string, inputType?: string) => string | null;
  getConnectedSourceNodeByType: (nodeId: string, types: string | string[]) => GraphNode | null;
  getPrimaryInputSourceNode: (nodeId: string, preferredInputType?: string) => GraphNode | null;
  getUpstreamNodeByType: (
    nodeId: string,
    types: string | string[],
    maxDepth?: number,
  ) => GraphNode | null;
  getNodeById: (nodeId: string) => GraphNode | null;
  getInputConnections: (nodeId: string, inputType?: string) => GraphConnection[];
};

export const useGraphRuntimeBindings = ({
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
  previewSync,
  promptLibraryForm,
  setPromptLibrary,
  setPromptLibraryForm,
  selectedNodeIdRef,
  selectedNodeIdsRef,
  nodesRef,
  connectionsRef,
  screenToWorld,
  getConnectedInputImages,
  getConnectedVideoInputNode,
  getConnectedVideoAnalyzeNode,
  getConnectedTextNodes,
  getOutputConnections,
  getConnectedImageForInput,
  getConnectedSourceNodeByType,
  getPrimaryInputSourceNode,
  getUpstreamNodeByType,
  getNodeById,
  getInputConnections,
}: GraphRuntimeBindingsParams) => {
  const { addPromptLibraryItem, removePromptLibraryItem, applyLibraryPrompt } =
    usePromptLibraryActions({
      promptLibraryForm,
      setPromptLibrary,
      setPromptLibraryForm,
      updateNodeSettings,
    });

  const { generateGridPrompt, handleUpscale } = useGridPromptActions({
    selectedNodeIdRef,
    nodesRef,
    getConnectedInputImages,
    updateNodeSettings,
  });

  const { handleSplitGridImage, handleSplitGridFromUrl } = useGridImageActions({
    selectedNodeIdRef,
    selectedNodeIdsRef,
    nodesRef,
    setNodes,
    screenToWorld,
  });

  const { autoArrangeNodes } = useAutoArrangeNodes({
    nodesRef,
    selectedNodeIdRef,
    selectedNodeIdsRef,
    connectionsRef,
    setNodes,
  });

  const nodeRuntime = useMemo(
    () =>
      createNodeRuntime({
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
        applyStoryboardResult: previewSync?.applyStoryboardResult,
        markStoryboardFailed: previewSync?.markStoryboardFailed,
      }),
    [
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
      previewSync,
    ],
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!import.meta.env.DEV) return;
    const win = window as unknown as {
      __PAICANVAS_E2E__?: boolean;
      __PAICANVAS_TEST__?: {
        connectNodes?: (from: string, to: string, inputType?: string) => void;
        addNode?: (...args: unknown[]) => void;
        setNodes?: (updater: NodesUpdater) => void;
        setConnections?: (updater: ConnectionsUpdater) => void;
        getNodes?: () => GraphNode[];
        getConnections?: () => GraphConnection[];
        setSelection?: (nextSet: Set<string>, nextActiveId: string | null) => void;
      };
    };
    if (!win.__PAICANVAS_E2E__) return;
    win.__PAICANVAS_TEST__ = {
      connectNodes,
      addNode,
      setNodes,
      setConnections,
      getNodes: () => nodesRef.current,
      getConnections: () => connectionsRef.current,
      setSelection,
    };
    return () => {
      if (win.__PAICANVAS_TEST__?.connectNodes === connectNodes) {
        delete win.__PAICANVAS_TEST__;
      }
    };
  }, [addNode, connectNodes, setConnections, setNodes, setSelection, nodesRef, connectionsRef]);

  const nodeReadModel = useMemo(
    () => ({
      getConnectedInputImages,
      getConnectedVideoInputNode,
      getConnectedVideoAnalyzeNode,
      getConnectedTextNodes,
      getOutputConnections,
      getConnectedImageForInput,
      getConnectedSourceNodeByType,
      getPrimaryInputSourceNode,
      getUpstreamNodeByType,
      getNodeById,
      getInputConnections,
    }),
    [
      getConnectedInputImages,
      getConnectedVideoInputNode,
      getConnectedVideoAnalyzeNode,
      getConnectedTextNodes,
      getOutputConnections,
      getConnectedImageForInput,
      getConnectedSourceNodeByType,
      getPrimaryInputSourceNode,
      getUpstreamNodeByType,
      getNodeById,
      getInputConnections,
    ],
  );

  return {
    addPromptLibraryItem,
    removePromptLibraryItem,
    applyLibraryPrompt,
    generateGridPrompt,
    handleUpscale,
    handleSplitGridImage,
    handleSplitGridFromUrl,
    autoArrangeNodes,
    nodeRuntime,
    nodeReadModel,
  };
};
