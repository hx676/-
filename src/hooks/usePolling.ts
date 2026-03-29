import { getBackendTask } from '../api/tasks';
import type { GraphNode } from '../domains/types/graphTypes';
import type { HistoryItem } from '../domains/types/historyTypes';
import type { SplitImageInfo } from '../services/generation/providers/midjourney';
import {
  buildTaskErrorMessage,
  extractTaskOutputUrls,
  extractTaskProgress,
  isTerminalTaskStatus,
  normalizeTaskStatus,
} from '../services/generation/polling';

type Updater<T> = T | ((prev: T) => T);

type UpdatePreviewFromTask = (
  taskId: string,
  url: string,
  contentType?: string,
  sourceNodeId?: string | null,
  mjImages?: string[] | null,
) => void;

type UpdateShot = (nodeId: string, shotId: string, updates: Record<string, unknown>) => void;

type GetVideoMetadata = (url: string) => Promise<{ duration: number; w: number; h: number }>;

type PreviewSync = {
  applyPreview?: (payload: {
    taskId: string;
    url: string;
    contentType?: string;
    sourceNodeId?: string | null;
    mjImages?: string[] | null;
  }) => void;
};

type UsePollingParams = {
  setHistory: (updater: Updater<HistoryItem[]>) => void;
  setNodes: (updater: Updater<GraphNode[]>) => void;
  updatePreviewFromTask: UpdatePreviewFromTask;
  updateShot: UpdateShot;
  getVideoMetadata: GetVideoMetadata;
  historyMap: Map<string, HistoryItem>;
  storyboardTaskMapRef: { current: Map<string, { nodeId: string; shotId: string }> };
  splitMidjourneyImage: (imageUrl: string, ratio?: string) => Promise<SplitImageInfo[]>;
  previewSync?: PreviewSync;
};

type PollKind = 'image' | 'video';

export const usePolling = ({
  setHistory,
  setNodes,
  updatePreviewFromTask,
  updateShot,
  getVideoMetadata,
  historyMap,
  storyboardTaskMapRef,
  splitMidjourneyImage,
  previewSync,
}: UsePollingParams) => {
  const resolvePreviewUpdater = (): UpdatePreviewFromTask => {
    if (previewSync?.applyPreview) {
      return (
        taskId: string,
        url: string,
        contentType = 'image',
        sourceNodeId?: string | null,
        mjImages?: string[] | null,
      ) => {
        previewSync.applyPreview({ taskId, url, contentType, sourceNodeId, mjImages });
      };
    }
    return updatePreviewFromTask;
  };

  const applyTaskFailure = (taskId: string, message: string, sourceNodeId?: string | null) => {
    setHistory((prev) =>
      prev.map((hItem) =>
        hItem.id === taskId ? { ...hItem, status: 'failed', errorMsg: message } : hItem,
      ),
    );

    const storyboardTask = storyboardTaskMapRef.current.get(taskId);
    if (storyboardTask) {
      updateShot(storyboardTask.nodeId, storyboardTask.shotId, { status: 'draft' });
      storyboardTaskMapRef.current.delete(taskId);
    }

    if (!sourceNodeId) return;
    requestAnimationFrame(() => {
      setNodes((prevNodes) =>
        prevNodes.map((n) => {
          if (n.id !== sourceNodeId) return n;
          if (
            n.type === 'generate-character-image' ||
            n.type === 'generate-scene-image' ||
            n.type === 'generate-character-video' ||
            n.type === 'generate-scene-video'
          ) {
            return {
              ...n,
              settings: {
                ...n.settings,
                isGenerating: false,
                progress: 0,
                error: message,
              },
            };
          }
          return n;
        }),
      );
    });
  };

  const applyImageTaskSuccess = async (
    taskId: string,
    outputUrls: string[],
    width: number,
    height: number,
    sourceNodeId?: string | null,
  ) => {
    if (outputUrls.length === 0) {
      applyTaskFailure(taskId, '未找到图片URL', sourceNodeId);
      return;
    }

    const primaryUrl = outputUrls[0];
    const historyItem = historyMap.get(taskId);
    const durationMs = historyItem?.startTime ? Date.now() - historyItem.startTime : null;
    const nodeIdToUse = sourceNodeId || historyItem?.sourceNodeId || null;

    setHistory((prev) =>
      prev.map((hItem) =>
        hItem.id === taskId
          ? {
              ...hItem,
              status: 'completed',
              progress: 100,
              url: primaryUrl,
              width,
              height,
              durationMs,
              errorMsg: null,
              mjImages: outputUrls.length > 1 ? outputUrls : null,
              selectedMjImageIndex: outputUrls.length > 1 ? 0 : undefined,
            }
          : hItem,
      ),
    );

    resolvePreviewUpdater()(
      taskId,
      primaryUrl,
      'image',
      nodeIdToUse,
      outputUrls.length > 1 ? outputUrls : null,
    );

    if (!nodeIdToUse) return;
    requestAnimationFrame(() => {
      setNodes((prevNodes) =>
        prevNodes.map((n) => {
          if (n.id !== nodeIdToUse) return n;
          if (n.type === 'generate-character-image' || n.type === 'generate-scene-image') {
            return {
              ...n,
              content: primaryUrl,
              settings: {
                ...n.settings,
                imageUrl: primaryUrl,
                imageUrls: outputUrls,
                isGenerating: false,
                progress: 100,
                error: null,
                selectedImageIndex: outputUrls.length > 1 ? 0 : null,
              },
            };
          }
          return n;
        }),
      );
    });
  };

  const applyVideoTaskSuccess = async (
    taskId: string,
    primaryUrl: string,
    width: number,
    height: number,
    sourceNodeId?: string | null,
  ) => {
    const historyItem = historyMap.get(taskId);
    const durationMs = historyItem?.startTime ? Date.now() - historyItem.startTime : null;
    let finalWidth = width;
    let finalHeight = height;

    try {
      const metadata = await getVideoMetadata(primaryUrl);
      if (metadata?.w && metadata?.h) {
        finalWidth = metadata.w;
        finalHeight = metadata.h;
      }
    } catch {}

    setHistory((prev) =>
      prev.map((hItem) =>
        hItem.id === taskId
          ? {
              ...hItem,
              status: 'completed',
              progress: 100,
              url: primaryUrl,
              width: finalWidth,
              height: finalHeight,
              durationMs,
              errorMsg: null,
            }
          : hItem,
      ),
    );

    const storyboardTask = storyboardTaskMapRef.current.get(taskId);
    if (storyboardTask) {
      updateShot(storyboardTask.nodeId, storyboardTask.shotId, {
        video_url: primaryUrl,
        status: 'done',
      });
      storyboardTaskMapRef.current.delete(taskId);
      return;
    }

    const nodeIdToUse = sourceNodeId || historyItem?.sourceNodeId || null;
    if (nodeIdToUse) {
      resolvePreviewUpdater()(taskId, primaryUrl, 'video', nodeIdToUse);
    }

    if (!nodeIdToUse) return;
    requestAnimationFrame(() => {
      setNodes((prevNodes) =>
        prevNodes.map((n) => {
          if (n.id !== nodeIdToUse) return n;
          if (n.type === 'generate-character-video' || n.type === 'generate-scene-video') {
            return {
              ...n,
              content: primaryUrl,
              settings: {
                ...n.settings,
                videoUrl: primaryUrl,
                isGenerating: false,
                progress: 100,
                error: null,
              },
            };
          }
          return n;
        }),
      );
    });
  };

  const applyTaskProgress = (
    taskId: string,
    progress: number,
    sourceNodeId?: string | null,
    kind: PollKind = 'image',
  ) => {
    setHistory((prev) =>
      prev.map((hItem) =>
        hItem.id === taskId ? { ...hItem, status: 'generating', progress, errorMsg: null } : hItem,
      ),
    );

    if (!sourceNodeId) return;
    requestAnimationFrame(() => {
      setNodes((prevNodes) =>
        prevNodes.map((n) => {
          if (n.id !== sourceNodeId) return n;
          if (
            (kind === 'image' &&
              (n.type === 'generate-character-image' || n.type === 'generate-scene-image')) ||
            (kind === 'video' &&
              (n.type === 'generate-character-video' || n.type === 'generate-scene-video'))
          ) {
            return {
              ...n,
              settings: {
                ...n.settings,
                progress,
                isGenerating: true,
                error: null,
              },
            };
          }
          return n;
        }),
      );
    });
  };

  const pollBackendTask = async ({
    taskId,
    sourceNodeId,
    width,
    height,
    attempt = 0,
    kind,
    maxAttempts = 300,
  }: {
    taskId: string;
    sourceNodeId?: string | null;
    width: number;
    height: number;
    attempt?: number;
    kind: PollKind;
    maxAttempts?: number;
  }) => {
    if (attempt > maxAttempts) {
      applyTaskFailure(taskId, '任务轮询超时', sourceNodeId);
      return;
    }

    try {
      const response = await getBackendTask(taskId);
      const status = normalizeTaskStatus(response);
      const progress = extractTaskProgress(response, attempt);
      const outputUrls = extractTaskOutputUrls(response);

      if (status === 'completed') {
        if (kind === 'image') {
          await applyImageTaskSuccess(
            taskId,
            outputUrls,
            response.width || width,
            response.height || height,
            sourceNodeId,
          );
        } else {
          const primaryUrl = outputUrls[0] || response.url || '';
          if (!primaryUrl) {
            applyTaskFailure(taskId, '未找到视频URL', sourceNodeId);
            return;
          }
          await applyVideoTaskSuccess(
            taskId,
            primaryUrl,
            response.width || width,
            response.height || height,
            sourceNodeId,
          );
        }
        return;
      }

      if (status === 'failed' || status === 'cancelled') {
        applyTaskFailure(
          taskId,
          buildTaskErrorMessage(response, `任务${status === 'cancelled' ? '已取消' : '失败'}`),
          sourceNodeId,
        );
        return;
      }

      applyTaskProgress(taskId, progress, sourceNodeId, kind);

      if (!isTerminalTaskStatus(status)) {
        const delay = progress >= 90 ? 1000 : progress >= 70 ? 2000 : progress >= 50 ? 3000 : 5000;
        setTimeout(
          () =>
            pollBackendTask({
              taskId,
              sourceNodeId,
              width,
              height,
              attempt: attempt + 1,
              kind,
              maxAttempts,
            }),
          delay,
        );
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : '网络错误';
      if (attempt >= 2) {
        applyTaskFailure(taskId, `轮询失败: ${message}`, sourceNodeId);
        return;
      }
      setTimeout(
        () =>
          pollBackendTask({
            taskId,
            sourceNodeId,
            width,
            height,
            attempt: attempt + 1,
            kind,
            maxAttempts,
          }),
        5000,
      );
    }
  };

  const pollImageTask = (
    taskId: string,
    _taskIdForPoll: string,
    _baseUrl: string,
    _apiKey: string,
    w: number,
    h: number,
    sourceNodeId?: string | null,
    attempt = 0,
    isBananaModel = false,
  ) => {
    void _taskIdForPoll;
    void _baseUrl;
    void _apiKey;
    return pollBackendTask({
      taskId,
      sourceNodeId,
      width: w,
      height: h,
      attempt,
      kind: 'image',
      maxAttempts: isBananaModel ? 160 : 300,
    });
  };

  const pollMidjourneyJob = (
    _jobId: string,
    taskId: string,
    _baseUrl: string,
    _apiKey: string,
    _mjMode = 'fast',
    w: number,
    h: number,
    attempt = 0,
  ) => {
    void _jobId;
    void _baseUrl;
    void _apiKey;
    void _mjMode;
    void splitMidjourneyImage;
    return pollBackendTask({
      taskId,
      width: w,
      height: h,
      attempt,
      kind: 'image',
      maxAttempts: 120,
    });
  };

  const pollSoraJob = (
    _jobId: string,
    taskId: string,
    _baseUrl: string,
    _apiKey: string,
    w: number,
    h: number,
    modelId = '',
    attempt = 0,
  ) => {
    void _jobId;
    void _baseUrl;
    void _apiKey;
    return pollBackendTask({
      taskId,
      width: w,
      height: h,
      attempt,
      kind: 'video',
      maxAttempts: modelId === 'sora-2-pro' ? 360 : modelId.includes('sora') ? 180 : 80,
    });
  };

  const pollVeoJob = (
    _jobId: string,
    taskId: string,
    _baseUrl: string,
    _apiKey: string,
    w: number,
    h: number,
    attempt = 0,
  ) => {
    void _jobId;
    void _baseUrl;
    void _apiKey;
    return pollBackendTask({
      taskId,
      width: w,
      height: h,
      attempt,
      kind: 'video',
      maxAttempts: 90,
    });
  };

  return { pollVeoJob, pollSoraJob, pollMidjourneyJob, pollImageTask };
};
