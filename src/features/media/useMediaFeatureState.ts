import { useMemo, useRef } from 'react';
import { createMediaAnalysisActions } from '../../domains/media/analysisActions';
import { useVideoKeyframeActions } from '../../hooks/useVideoKeyframeActions';
import { useMediaInputActions } from '../../hooks/useMediaInputActions';
import { useExtractWorkflowActions } from '../../hooks/useExtractWorkflowActions';
import { usePromptFilter } from '../../hooks/usePromptFilter';
import { requestMediaAnalysis } from '../../api/analysis';
import { extractKeyFrames, getImageDimensions, getVideoMetadata } from '../../utils/media';
import type { GraphNode } from '../../domains/types/graphTypes';
import type { HistoryItem } from '../../domains/types/historyTypes';
import type { ApiConfig } from '../../stores/apiConfigStore';

type NodesUpdater = GraphNode[] | ((prev: GraphNode[]) => GraphNode[]);

type MediaFeatureStateParams = {
  apiConfigs: ApiConfig[];
  setSettingsOpen: (value: boolean) => void;
  nodesMap: Map<string, GraphNode>;
  setNodes: (updater: NodesUpdater) => void;
  setConnections: (updater: unknown) => void;
  setHistory: (updater: HistoryItem[] | ((prev: HistoryItem[]) => HistoryItem[])) => void;
  getConnectedVideoInputNode: (nodeId: string) => GraphNode | null;
  createStoryboardFromAnalysisResult: (...args: unknown[]) => void;
};

export const useMediaFeatureState = ({
  apiConfigs,
  setSettingsOpen,
  nodesMap,
  setNodes,
  setConnections,
  setHistory,
  getConnectedVideoInputNode,
  createStoryboardFromAnalysisResult,
}: MediaFeatureStateParams) => {
  const { filterCharacterPrompt, filterScenePrompt } = usePromptFilter({
    apiConfigs,
  });

  const { handleAutoExtractKeyframes, handleSmartExtractKeyframes } = useVideoKeyframeActions({
    nodesMap,
    setNodes,
    extractKeyFrames,
  });

  const {
    handleDrop,
    handleDragOver,
    handleDragLeave,
    handleFileUpload,
    handleVideoFileUpload,
    handleVideoDrop,
  } = useMediaInputActions({
    setNodes,
    getImageDimensions,
    getVideoMetadata,
  });

  const { handleGeneratePrompts, handleAutoVideoAnalysis } = useMemo(
    () =>
      createMediaAnalysisActions({
        apiConfigs,
        setSettingsOpen,
        nodesMap,
        setNodes,
        setHistory,
        getConnectedVideoInputNode,
        createStoryboardFromAnalysisResult,
      }),
    [
      apiConfigs,
      setSettingsOpen,
      nodesMap,
      setNodes,
      setHistory,
      getConnectedVideoInputNode,
      createStoryboardFromAnalysisResult,
    ],
  );

  const { getStylePrefix, generateFullWorkflow } = useExtractWorkflowActions({
    nodesMap,
    setNodes,
    setConnections,
  });

  const frameSelectionRef = useRef<Record<string, number>>({});

  const handleToggleKeyframe = (
    nodeId: string,
    frame: { time?: number; url?: string },
    index = 0,
    event: MouseEvent | null = null,
  ) => {
    const shiftKey = !!event?.shiftKey;
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== nodeId) return n;
        const frames = n.frames || [];
        const keyOf = (f: { time?: number; url?: string }) => `${f.time}-${f.url}`;
        const frameMap = new Map(frames.map((f) => [keyOf(f), f]));
        const currentSelected = n.selectedKeyframes || [];
        let nextSelected = [...currentSelected];

        if (
          shiftKey &&
          frameSelectionRef.current[nodeId] !== undefined &&
          frameSelectionRef.current[nodeId] !== null &&
          frames.length > 0
        ) {
          const lastIndex = frameSelectionRef.current[nodeId];
          const start = Math.min(lastIndex, index);
          const end = Math.max(lastIndex, index);
          const rangeFrames = frames.slice(start, end + 1);
          const selectedKeys = new Set(nextSelected.map(keyOf));
          rangeFrames.forEach((f) => selectedKeys.add(keyOf(f)));
          nextSelected = Array.from(selectedKeys)
            .map((k) => frameMap.get(k))
            .filter(Boolean) as typeof nextSelected;
        } else {
          const exists = nextSelected.some((f) => keyOf(f) === keyOf(frame));
          nextSelected = exists
            ? nextSelected.filter((f) => keyOf(f) !== keyOf(frame))
            : [...nextSelected, frame];
        }

        frameSelectionRef.current[nodeId] = index;
        return { ...n, selectedKeyframes: nextSelected };
      }),
    );
  };

  const handleExtractVoiceover = async (nodeId: string) => {
    const node = nodesMap.get(nodeId);
    if (!node || node.type !== 'video-analyze') return;

    const videoInputNode = getConnectedVideoInputNode(nodeId);
    if (!videoInputNode || !videoInputNode.content) {
      alert('请先连接一个包含视频的视频输入节点');
      return;
    }

    const config = apiConfigs.find((c) => c.id === node.settings?.model || 'gemini-3-pro');
    if (!config) {
      alert('请先选择可用的分析模型');
      setSettingsOpen(true);
      return;
    }

    setNodes((prev) =>
      prev.map((n) =>
        n.id === nodeId ? { ...n, isExtractingVoiceover: true, voiceoverResults: [] as any[] } : n,
      ),
    );

    const videoFileName = videoInputNode.videoFileName || 'video.mp4';
    const videoDuration = videoInputNode.videoMeta?.duration || 0;

    try {
      const systemPrompt = `你是一个专业的视频口播文案提取助手。请分析提供的视频，提取每一秒的口播内容。\n\n请返回严格的 JSON 格式，结构如下：\n{\n  "video_id": "${videoFileName}",\n  "duration": ${videoDuration},\n  "voiceover": [\n    { "time": 0, "text": "..." }\n  ]\n}`;

      const userContent = `请提取口播文案（视频时长 ${videoDuration} 秒）。`;
      const apiMessages = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent },
      ] as Array<{ role: 'system' | 'user'; content: string }>;

      const aiContent =
        (await requestMediaAnalysis({
          modelId: config.modelName || config.id,
          messages: apiMessages,
          mode: 'voiceover',
        })) || '{}';

      let jsonStr = aiContent.trim();
      if (jsonStr.startsWith('```')) {
        jsonStr = jsonStr.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
      }

      let result;
      try {
        result = JSON.parse(jsonStr);
      } catch (error) {
        try {
          jsonStr = jsonStr.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*/g, '');
          jsonStr = jsonStr.replace(/,(\s*[}\]])/g, '$1');
          result = JSON.parse(jsonStr);
        } catch (e2) {
          throw new Error('模型返回的不是有效的 JSON 格式');
        }
      }

      setNodes((prev) =>
        prev.map((n) =>
          n.id === nodeId
            ? { ...n, isExtractingVoiceover: false, voiceoverResults: result.voiceover || [] }
            : n,
        ),
      );
    } catch (error) {
      console.error('提取口播文案失败', error);
      setNodes((prev) =>
        prev.map((n) =>
          n.id === nodeId
            ? {
                ...n,
                isExtractingVoiceover: false,
                errorMsg: (error as Error).message || '提取口播文案失败',
              }
            : n,
        ),
      );
    }
  };

  return {
    filterCharacterPrompt,
    filterScenePrompt,
    handleAutoExtractKeyframes,
    handleSmartExtractKeyframes,
    handleToggleKeyframe,
    handleDrop,
    handleDragOver,
    handleDragLeave,
    handleFileUpload,
    handleVideoFileUpload,
    handleVideoDrop,
    handleGeneratePrompts,
    handleAutoVideoAnalysis,
    handleExtractVoiceover,
    getStylePrefix,
    generateFullWorkflow,
  };
};
