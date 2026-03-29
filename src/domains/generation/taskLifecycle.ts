import { createBackendTask } from '../../api/tasks';
import { useModelUsageStore } from '../../stores/modelUsageStore';
import type { ModelLibraryEntry } from '../ai/types';
import type { GraphConnection, GraphNode, GraphNodeByType } from '../types/graphTypes';
import type { HistoryItem } from '../types/historyTypes';
import { getImageDimensions } from '../../utils/media';
import { calculateResolution, getModelParams } from '../../utils/resolution';

type Updater<T> = T | ((prev: T) => T);

type ApiConfigLike = {
  modelName?: string;
  provider?: string;
  apiType?: string;
  forceAsync?: boolean;
  [key: string]: unknown;
};

type PreviewSyncApi = {
  applyPreview?: (payload: Record<string, unknown>) => void;
  markStoryboardFailed?: (payload: { taskId: string }) => void;
};

export type TaskLifecycleDeps = {
  apiConfigsMap: Map<string, ApiConfigLike>;
  modelLibrary?: ModelLibraryEntry[];
  setSettingsOpen: (value: boolean) => void;
  nodes: GraphNode[];
  connections: GraphConnection[];
  nodesMap: Map<string, GraphNode>;
  setHistory: (updater: Updater<HistoryItem[]>) => void;
  historyMap: Map<string, HistoryItem>;
  setNodes: (updater: Updater<GraphNode[]>) => void;
  getConnectedImageForInput?: (nodeId?: string, inputType?: string) => string | null;
  storyboardTaskMapRef: { current: Map<string, { nodeId: string; shotId: string }> };
  previewSync?: PreviewSyncApi;
};

const buildCustomParamsMap = (entry?: ModelLibraryEntry) => {
  const map: Record<string, unknown> = {};
  if (!entry?.customParams) return map;
  entry.customParams.forEach((param) => {
    if (!param?.name) return;
    if (param.values && param.values.length > 0) {
      map[param.name] = param.values[0];
    }
  });
  return map;
};

const updateImageNodeCompletion = ({
  setNodes,
  sourceNodeId,
  primaryUrl,
  imageUrls,
}: {
  setNodes: (updater: Updater<GraphNode[]>) => void;
  sourceNodeId: string | null;
  primaryUrl: string;
  imageUrls: string[];
}) => {
  if (!sourceNodeId) return;
  setNodes((prevNodes) =>
    prevNodes.map((n) => {
      if (n.id !== sourceNodeId) return n;
      if (n.type !== 'generate-character-image' && n.type !== 'generate-scene-image') {
        return n;
      }
      const imageNode = n as GraphNodeByType<'generate-character-image' | 'generate-scene-image'>;
      return {
        ...imageNode,
        content: primaryUrl || imageNode.content,
        settings: {
          ...imageNode.settings,
          imageUrl: primaryUrl || imageNode.settings?.imageUrl,
          imageUrls: imageUrls.length > 0 ? imageUrls : imageNode.settings?.imageUrls,
          isGenerating: false,
          progress: 100,
          error: null,
          selectedImageIndex:
            imageUrls.length > 1 ? 0 : (imageNode.settings?.selectedImageIndex ?? null),
        },
      };
    }),
  );
};

const updateVideoNodeCompletion = ({
  setNodes,
  sourceNodeId,
  primaryUrl,
}: {
  setNodes: (updater: Updater<GraphNode[]>) => void;
  sourceNodeId: string | null;
  primaryUrl: string;
}) => {
  if (!sourceNodeId) return;
  setNodes((prevNodes) =>
    prevNodes.map((n) => {
      if (n.id !== sourceNodeId) return n;
      if (n.type !== 'generate-character-video' && n.type !== 'generate-scene-video') {
        return n;
      }
      const videoNode = n as GraphNodeByType<'generate-character-video' | 'generate-scene-video'>;
      return {
        ...videoNode,
        content: primaryUrl || videoNode.content,
        settings: {
          ...videoNode.settings,
          isGenerating: false,
          progress: 100,
          error: null,
        },
      };
    }),
  );
};

export const createTaskLifecycle = ({
  apiConfigsMap,
  modelLibrary,
  setSettingsOpen,
  nodes,
  connections,
  nodesMap,
  setHistory,
  setNodes,
  getConnectedImageForInput,
  storyboardTaskMapRef,
  previewSync,
}: TaskLifecycleDeps) => {
  const startGeneration = async (
    prompt: string,
    type: 'image' | 'video' | string,
    sourceImages?: string[] | string | null,
    nodeId?: string,
    options: Record<string, any> = {},
  ) => {
    const connectedImages = Array.isArray(sourceImages)
      ? sourceImages
      : sourceImages
        ? [sourceImages]
        : [];
    const sourceImage = connectedImages.length > 0 ? connectedImages[0] : undefined;

    if (!prompt && !sourceImage) {
      alert('请输入提示词或连接参考图片');
      return;
    }

    let parsedPrompt = prompt || '';
    if (parsedPrompt) {
      const NODE_REGEX = /\{\{node:([^}:]+)(?::([^}]+))?\}\}/g;
      parsedPrompt = parsedPrompt.replace(NODE_REGEX, (_match, nId, property) => {
        const refNode = nodes.find((n) => n.id === nId);
        if (refNode) {
          if (property) {
            const propVal = (refNode as any).settings?.[property];
            if (propVal && typeof propVal === 'string' && propVal !== '不指定') {
              return propVal;
            }
          } else {
            if (refNode.type === 'camera-node' && (refNode as any).settings?.outputPrompt) {
              return (refNode as any).settings.outputPrompt;
            }
            if (refNode.type === 'text-node' && (refNode as any).settings?.text) {
              return (refNode as any).settings.text;
            }
            if ((refNode as any).settings?.outputText) {
              return (refNode as any).settings.outputText;
            }
          }
        }
        return '';
      });

      const CAMERA_MOVEMENT_REGEX = /\{\{camera-movement:([^}]+)\}\}/g;
      parsedPrompt = parsedPrompt.replace(CAMERA_MOVEMENT_REGEX, (_match, data) => {
        const parts = String(data).split('|');
        return parts.length > 1 ? parts[1] || '' : '';
      });

      parsedPrompt = parsedPrompt.replace(/\s{2,}/g, ' ').trim();
    }
    prompt = parsedPrompt;

    const node =
      nodeId && nodeId.startsWith('storyboard-') && nodeId.includes('-shot-')
        ? null
        : nodes.find((n) => n.id === nodeId) || null;

    const generationSettings = (node?.settings ?? {}) as {
      model?: string;
      ratio?: string;
      resolution?: string;
      duration?: string;
    };

    let finalMaskContent = node?.maskContent || null;
    if (!finalMaskContent) {
      let incomingConn = connections.find(
        (c) => c.to === nodeId && (!c.inputType || c.inputType === 'default'),
      );
      if (!incomingConn) {
        incomingConn = connections.find((c) => c.to === nodeId);
      }
      if (incomingConn) {
        const sourceNode = nodesMap.get(incomingConn.from);
        if (sourceNode && sourceNode.maskContent) {
          finalMaskContent = sourceNode.maskContent;
        }
      }
    }

    const modelId =
      options.model || generationSettings.model || (type === 'image' ? 'nano-banana' : 'sora-2');

    useModelUsageStore.getState().recordUsage(modelId);

    const config = apiConfigsMap.get(modelId);
    if (!config) {
      alert('请先选择可用模型');
      setSettingsOpen(true);
      return;
    }

    if (prompt && (modelId.includes('sora') || modelId === 'sora-2' || modelId === 'sora-2-pro')) {
      prompt = prompt
        .replace(
          /@([a-zA-Z0-9_\.]+)(?![a-zA-Z0-9_\.])/g,
          (_match, username: string) => `@{${username}}`,
        )
        .replace(/@\{([^\}]+)\}/g, (_match, username: string) => ` @{${username}} `)
        .replace(/\s{2,}/g, ' ')
        .trim();
    }

    let ratio =
      options.ratio || generationSettings.ratio || (modelId.includes('grok') ? '3:2' : '1:1');
    let resolution = generationSettings.resolution || (modelId.includes('grok') ? '1080P' : 'Auto');

    const normalizeBananaResolution = (r: string) => {
      const lower = String(r).trim().toLowerCase();
      if (lower === '1k') return '1K';
      if (lower === '2k') return '2K';
      if (lower === '4k') return '4K';
      return r;
    };

    if (
      (modelId.includes('banana') || String(config?.modelName || '').includes('nano-banana')) &&
      typeof resolution === 'string'
    ) {
      resolution = normalizeBananaResolution(resolution);
    }

    let { sizeStr, w, h } = getModelParams(modelId, ratio, resolution);

    if (resolution === 'Auto' && ratio === 'Auto' && sourceImage) {
      try {
        const dims = await getImageDimensions(sourceImage);
        w = Math.round(dims.w / 64) * 64;
        h = Math.round(dims.h / 64) * 64;
        sizeStr = `${w}x${h}`;
      } catch {}
    } else if ((!w || !h) && typeof ratio === 'string' && typeof resolution === 'string') {
      const def = calculateResolution(ratio, resolution);
      w = def.w;
      h = def.h;
      sizeStr = def.str;
    }

    if (sourceImage && ratio === 'Auto' && ['1K', '2K', '4K'].includes(resolution)) {
      try {
        const dims = await getImageDimensions(sourceImage);
        const longSideTarget = resolution === '4K' ? 4096 : resolution === '2K' ? 2048 : 1024;
        const maxSide = Math.max(dims.w, dims.h) || 1;
        const scale = longSideTarget / maxSide;
        w = Math.max(16, Math.round((dims.w * scale) / 16) * 16);
        h = Math.max(16, Math.round((dims.h * scale) / 16) * 16);
        sizeStr = `${w}x${h}`;
      } catch {}
    }

    const duration = options.duration
      ? String(options.duration).replace('s', '')
      : generationSettings.duration?.replace('s', '') || '5';
    const durationNum = parseInt(modelId.includes('veo') ? '8' : duration, 10) || 5;

    const taskId = `${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
    const initialState = { taskId, status: 'generating' };
    const actualSourceNodeId = node?.id || nodeId || null;
    const now = Date.now();

    const getModelDisplayName = () => {
      if (modelId.includes('jimeng-4.5')) return 'Jimeng 4.5';
      if (modelId.includes('jimeng-4.1')) return 'Jimeng 4.1';
      if (modelId.includes('jimeng-3.1')) return 'Jimeng 3.1';
      return config?.provider || modelId;
    };

    setHistory((prev) => [
      {
        id: taskId,
        type,
        url: '',
        prompt: prompt || (sourceImage ? `Img2${type === 'image' ? 'Img' : 'Vid'}` : 'Untitled'),
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        status: 'generating',
        progress: 5,
        modelName: getModelDisplayName(),
        width: w,
        height: h,
        remoteTaskId: null,
        apiConfig: { modelId },
        sourceNodeId: actualSourceNodeId,
        startTime: now,
        durationMs: null,
        ratio,
      },
      ...prev,
    ]);

    if (
      actualSourceNodeId &&
      actualSourceNodeId.startsWith('storyboard-') &&
      actualSourceNodeId.includes('-shot-')
    ) {
      const parts = actualSourceNodeId.split('-shot-');
      if (parts.length === 2) {
        storyboardTaskMapRef.current.set(taskId, {
          nodeId: parts[0].replace('storyboard-', ''),
          shotId: parts[1],
        });
      }
    }

    try {
      const templateEntry = modelLibrary?.find(
        (entry) => entry.modelName === modelId || entry.id === modelId,
      );
      const customParams = buildCustomParamsMap(templateEntry);
      const backendTask = await createBackendTask({
        type: type === 'video' ? 'video' : 'image',
        modelId,
        prompt,
        ratio,
        resolution,
        duration: durationNum,
        width: w,
        height: h,
        size: sizeStr,
        sourceImages: connectedImages,
        sourceImage,
        sourceNodeId: actualSourceNodeId,
        options,
        maskDataUrl: finalMaskContent,
        customParams,
      });

      const outputUrls =
        backendTask.outputUrls || backendTask.urls || (backendTask.url ? [backendTask.url] : []);
      const normalizedStatus = String(backendTask.status || '').toLowerCase();
      const remoteTaskId = backendTask.remoteTaskId || backendTask.taskId || null;

      if (
        outputUrls.length > 0 ||
        normalizedStatus === 'completed' ||
        normalizedStatus === 'succeeded'
      ) {
        const primaryUrl = outputUrls[0] || backendTask.url || '';
        const durationMs = Date.now() - now;

        setHistory((prev) =>
          prev.map((hItem) =>
            hItem.id === taskId
              ? {
                  ...hItem,
                  status: 'completed',
                  progress: 100,
                  url: primaryUrl,
                  urls: outputUrls.length > 0 ? outputUrls : undefined,
                  remoteTaskId,
                  width: backendTask.width || w,
                  height: backendTask.height || h,
                  durationMs,
                  mjImages: type === 'image' && outputUrls.length > 1 ? outputUrls : null,
                  selectedMjImageIndex: type === 'image' && outputUrls.length > 1 ? 0 : undefined,
                }
              : hItem,
          ),
        );

        if (primaryUrl && previewSync?.applyPreview) {
          previewSync.applyPreview({
            taskId,
            url: primaryUrl,
            contentType: type === 'video' ? 'video' : 'image',
            sourceNodeId: actualSourceNodeId,
            mjImages: type === 'image' && outputUrls.length > 1 ? outputUrls : null,
          });
        }

        if (type === 'image') {
          updateImageNodeCompletion({
            setNodes,
            sourceNodeId: actualSourceNodeId,
            primaryUrl,
            imageUrls: outputUrls,
          });
        }

        if (type === 'video') {
          updateVideoNodeCompletion({
            setNodes,
            sourceNodeId: actualSourceNodeId,
            primaryUrl,
          });
        }

        return initialState;
      }

      if (normalizedStatus === 'queued' || normalizedStatus === 'running' || remoteTaskId) {
        setHistory((prev) =>
          prev.map((hItem) =>
            hItem.id === taskId
              ? { ...hItem, status: 'generating', progress: 10, remoteTaskId }
              : hItem,
          ),
        );
        return initialState;
      }

      if (normalizedStatus === 'failed' || backendTask.error || backendTask.message) {
        throw new Error(backendTask.error || backendTask.message || '任务创建失败');
      }

      return initialState;
    } catch (err) {
      console.error('[CONSOLE_ERROR]', err);
      let errorMsg = err instanceof Error ? err.message : '生成失败';

      try {
        if (typeof errorMsg === 'string' && errorMsg.trim().startsWith('{')) {
          const errorData = JSON.parse(errorMsg);
          if (errorData?.error?.message) errorMsg = errorData.error.message;
          else if (errorData?.error)
            errorMsg =
              typeof errorData.error === 'string'
                ? errorData.error
                : JSON.stringify(errorData.error);
          else if (errorData?.message) errorMsg = errorData.message;
        }
      } catch {}

      setHistory((prev) =>
        prev.map((hItem) =>
          hItem.id === taskId ? { ...hItem, status: 'failed', errorMsg } : hItem,
        ),
      );
      if (previewSync?.markStoryboardFailed) {
        previewSync.markStoryboardFailed({ taskId });
      }
    }

    return initialState;
  };

  return { start: startGeneration };
};
