import { useCallback } from 'react';
import {
  getDefaultDurationForModel,
  getDefaultDurationsForModel,
} from '../domains/storyboard/durationRules';
import { buildShotsFromAnalysis } from '../domains/storyboard/shotTransforms';
import type { ApiConfig } from '../stores/apiConfigStore';
import type { GraphConnection, GraphNode } from '../domains/types/graphTypes';
import { buildGraphConnection, buildGraphNode } from '../domains/graph/graphAdapter';
import type { StoryboardShot } from '../domains/types/storyboardTypes';
import type { NodeSettingsUpdate } from '../nodes/types';

type Updater<T> = T | ((prev: T) => T);

type UseStoryboardActionsParams = {
  apiConfigs: ApiConfig[];
  apiConfigsMap: Map<string, ApiConfig>;
  nodesMap: Map<string, GraphNode>;
  updateNodeSettings: (nodeId: string, updates: NodeSettingsUpdate) => void;
  setNodes: (updater: Updater<GraphNode[]>) => void;
  setConnections: (updater: Updater<GraphConnection[]>) => void;
  getConnectedVideoAnalyzeNode: (nodeId: string) => GraphNode | null;
  updateShot: (nodeId: string, shotId: string, updates: Record<string, unknown>) => void;
  startGeneration: (
    prompt: string,
    type: string,
    sourceImages: string[],
    nodeId: string,
    options?: Record<string, unknown>,
  ) => void;
};

const buildShotPrompt = (shot: StoryboardShot) => {
  let finalPrompt = shot.prompt || '';
  if (!finalPrompt && shot.description) {
    finalPrompt = shot.description;
  }
  if (shot.tags && shot.tags.length > 0) {
    const styleText = shot.tags.join(', ');
    finalPrompt += `, ${styleText}`;
  }
  if (shot.camera) {
    finalPrompt += `, ${shot.camera} camera movement`;
  }
  return finalPrompt;
};

export const useStoryboardActions = ({
  apiConfigs,
  apiConfigsMap,
  nodesMap,
  updateNodeSettings,
  setNodes,
  setConnections,
  getConnectedVideoAnalyzeNode,
  updateShot,
  startGeneration,
}: UseStoryboardActionsParams) => {
  const addEmptyShot = useCallback(
    (nodeId: string) => {
      const node = nodesMap.get(nodeId);
      if (!node || node.type !== 'storyboard-node') return;
      const defaultModel =
        apiConfigs.find((c) => c.type === 'Video' && c.id === 'sora-2')?.id ||
        apiConfigs.find((c) => c.type === 'Video')?.id ||
        '';
      const newShot: StoryboardShot = {
        id: `shot-${Date.now()}`,
        scene_index: (node.settings?.shots?.length || 0) + 1,
        time_range: '',
        image_url: '',
        description: '',
        prompt: '',
        camera: '',
        tags: [],
        status: 'draft',
        model: defaultModel,
        ratio: '16:9',
        duration: getDefaultDurationForModel(defaultModel),
      };
      updateNodeSettings(nodeId, {
        shots: [...(node.settings?.shots || []), newShot],
      });
    },
    [apiConfigs, nodesMap, updateNodeSettings],
  );

  const deleteShot = useCallback(
    (nodeId: string, shotId: string) => {
      const node = nodesMap.get(nodeId);
      if (!node || node.type !== 'storyboard-node') return;
      const updatedShots = (node.settings?.shots || []).filter(
        (s: StoryboardShot) => s.id !== shotId,
      );
      updatedShots.forEach((shot: StoryboardShot, idx: number) => {
        shot.scene_index = idx + 1;
      });
      updateNodeSettings(nodeId, { shots: updatedShots });
    },
    [nodesMap, updateNodeSettings],
  );

  const importShotsFromAnalysis = useCallback(
    (nodeId: string) => {
      const storyboardNode = nodesMap.get(nodeId);
      if (!storyboardNode || storyboardNode.type !== 'storyboard-node') return;

      const analyzeNode = getConnectedVideoAnalyzeNode(nodeId);
      if (!analyzeNode || analyzeNode.type !== 'video-analyze') {
        alert('请先连接一个视频拆解节点');
        return;
      }

      const analysisResults =
        analyzeNode.settings?.analysisResults || analyzeNode.analysisResults || [];
      if (analysisResults.length === 0) {
        alert('视频拆解节点没有分析结果，请先执行分析');
        return;
      }

      const newShots = buildShotsFromAnalysis(analysisResults);
      updateNodeSettings(nodeId, { shots: newShots });
    },
    [getConnectedVideoAnalyzeNode, nodesMap, updateNodeSettings],
  );

  const createStoryboardFromAnalysisResult = useCallback(
    (analyzeNodeId: string, analysisResults: unknown[]) => {
      const analyzeNode = nodesMap.get(analyzeNodeId);
      if (!analyzeNode || !analysisResults || analysisResults.length === 0) {
        console.warn('[自动生成分镜表] 分析节点不存在或分析结果为空');
        return;
      }

      const newShots = buildShotsFromAnalysis(analysisResults, {
        includeGlobalCameraTag: true,
        preferGlobalCamera: true,
      });

      const newX = analyzeNode.x + analyzeNode.width + 100;
      const newY = analyzeNode.y;
      const storyboardId = `node-storyboard-${Date.now()}`;

      const newNode = buildGraphNode({
        id: storyboardId,
        type: 'storyboard-node',
        x: newX,
        y: newY,
        width: 600,
        height: 500,
        settings: {
          projectTitle: 'AI 拆解结果',
          shots: newShots,
        },
      });

      setNodes((prev) => [...prev, newNode]);
      setConnections((prev) => [
        ...prev,
        buildGraphConnection({
          id: `conn-${Date.now()}`,
          from: analyzeNodeId,
          to: storyboardId,
        }),
      ]);

      console.log('[自动生成分镜表] 已创建分镜表节点，包含', newShots.length, '个镜头');
    },
    [nodesMap, setConnections, setNodes],
  );

  const generateSingleShot = useCallback(
    (nodeId: string, shot: StoryboardShot) => {
      const finalPrompt = buildShotPrompt(shot);
      if (!finalPrompt) {
        alert('请至少填写画面描述或提示词');
        return;
      }

      const selectedModel =
        shot.model ||
        apiConfigs.find((c) => c.type === 'Video' && c.id === 'sora-2')?.id ||
        apiConfigs.find((c) => c.type === 'Video')?.id ||
        '';
      const modelConfig = apiConfigsMap.get(selectedModel);

      if (!modelConfig || modelConfig.type !== 'Video') {
        alert('请先选择一个视频模型');
        return;
      }

      const sourceImages: string[] = [];
      if (shot.image_url) {
        sourceImages.push(shot.image_url);
      }

      updateShot(nodeId, shot.id, { status: 'generating' });

      const overrideOptions = {
        model: selectedModel,
        ratio: shot.ratio || '16:9',
        duration: shot.duration || getDefaultDurationForModel(selectedModel),
      };

      const virtualNodeId = `storyboard-${nodeId}-shot-${shot.id}`;

      startGeneration(finalPrompt, 'video', sourceImages, virtualNodeId, overrideOptions);
    },
    [apiConfigs, apiConfigsMap, startGeneration, updateShot],
  );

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
