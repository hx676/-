import { useCallback } from 'react';
import { useStoryboardActions } from '../../hooks/useStoryboardActions';
import type { GraphNode } from '../../domains/types/graphTypes';
import type { StoryboardShot } from '../../domains/types/storyboardTypes';
import type { ApiConfig } from '../../stores/apiConfigStore';
import type { NodeSettingsUpdate } from '../../nodes/types';

type NodesUpdater = GraphNode[] | ((prev: GraphNode[]) => GraphNode[]);

type StoryboardShotsStateParams = {
  nodesMap: Map<string, GraphNode>;
  updateNodeSettings: (nodeId: string, updates: NodeSettingsUpdate) => void;
};

export const useStoryboardShotsState = ({
  nodesMap,
  updateNodeSettings,
}: StoryboardShotsStateParams) => {
  const updateShot = useCallback(
    (nodeId: string, shotId: string, updates: Record<string, unknown>) => {
      const node = nodesMap.get(nodeId);
      if (!node || node.type !== 'storyboard-node') return;
      const updatedShots = ((node.settings?.shots as StoryboardShot[] | undefined) || []).map(
        (shot) => (shot.id === shotId ? { ...shot, ...updates } : shot),
      );
      updateNodeSettings(nodeId, { shots: updatedShots });
    },
    [nodesMap, updateNodeSettings],
  );

  return { updateShot };
};

type StoryboardFeatureStateParams = {
  apiConfigs: ApiConfig[];
  apiConfigsMap: Map<string, ApiConfig>;
  nodesMap: Map<string, GraphNode>;
  updateNodeSettings: (nodeId: string, updates: NodeSettingsUpdate) => void;
  setNodes: (updater: NodesUpdater) => void;
  setConnections: (updater: unknown) => void;
  getConnectedVideoAnalyzeNode: (nodeId: string) => GraphNode | null;
  updateShot: (nodeId: string, shotId: string, updates: Record<string, unknown>) => void;
  startGeneration: (...args: unknown[]) => void;
};

export const useStoryboardFeatureState = ({
  apiConfigs,
  apiConfigsMap,
  nodesMap,
  updateNodeSettings,
  setNodes,
  setConnections,
  getConnectedVideoAnalyzeNode,
  updateShot,
  startGeneration,
}: StoryboardFeatureStateParams) => {
  const {
    addEmptyShot,
    deleteShot,
    importShotsFromAnalysis,
    createStoryboardFromAnalysisResult,
    generateSingleShot,
    getDefaultDurationForModel,
    getDefaultDurationsForModel,
  } = useStoryboardActions({
    apiConfigs,
    apiConfigsMap,
    nodesMap,
    updateNodeSettings,
    setNodes,
    setConnections,
    getConnectedVideoAnalyzeNode,
    updateShot,
    startGeneration,
  });

  return {
    addEmptyShot,
    deleteShot,
    importShotsFromAnalysis,
    createStoryboardFromAnalysisResult,
    generateSingleShot,
    getDefaultDurationForModel,
    getDefaultDurationsForModel,
  };
};
