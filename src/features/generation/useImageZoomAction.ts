import { useCallback } from 'react';
import { createBackendTask } from '../../api/tasks';
import { uploadImageToGetHttpUrl } from '../../services/utils/uploadUtils';
import type { GraphNode } from '../../domains/types/graphTypes';
import type { HistoryItem } from '../../domains/types/historyTypes';
import type { ApiConfig } from '../../stores/apiConfigStore';

type HistoryUpdater = HistoryItem[] | ((prev: HistoryItem[]) => HistoryItem[]);

type ImageZoomActionParams = {
  nodesMap: Map<string, GraphNode>;
  apiConfigs: ApiConfig[];
  setSettingsOpen: (value: boolean) => void;
  setHistory: (updater: HistoryUpdater) => void;
  pollMidjourneyJob: (...args: unknown[]) => void;
};

export const useImageZoomAction = ({
  nodesMap,
  apiConfigs,
  setSettingsOpen,
  setHistory,
  pollMidjourneyJob,
}: ImageZoomActionParams) => {
  const handleExpandImageZoom = useCallback(
    async (nodeId: string, zoomLevel: number) => {
      const node = nodesMap.get(nodeId);
      if (!node || !node.content) {
        console.warn('拓展图片: 节点不存在或没有图片内容');
        return;
      }

      // 查找 Midjourney 配置（优先使用节点设置中选择的模型）
      const mjSettings = node.settings as { mjModel?: string } | undefined;
      const selectedMjModelId = mjSettings?.mjModel || 'mj-v7';
      let mjConfig = apiConfigs.find((c) => c.id === selectedMjModelId);

      // 如果找不到，尝试查找任何 Midjourney 配置
      if (!mjConfig) {
        mjConfig = apiConfigs.find(
          (c) => c.id.includes('mj') || c.provider.toLowerCase().includes('midjourney'),
        );
      }

      if (!mjConfig) {
        alert('请先配置 Midjourney API');
        setSettingsOpen(true);
        return;
      }

      try {
        // 1. 上传图片获取 HTTP URL（如果是 data URL）
        let imageUrl = node.content;
        if (imageUrl.startsWith('data:')) {
          console.log('拓展图片: 开始上传图片获取 HTTP URL...', 'modelId:', selectedMjModelId);
          const httpUrl = await uploadImageToGetHttpUrl(imageUrl, '', '');
          if (!httpUrl) {
            console.error('拓展图片: 图片上传失败，所有方法都失败');
            alert('图片上传失败，无法进行拓展。请检查网络连接和API配置。');
            return;
          }
          console.log('拓展图片: 图片上传成功，HTTP URL:', httpUrl);
          imageUrl = httpUrl;
        } else if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
          console.log('拓展图片: 图片已经是HTTP URL，直接使用:', imageUrl);
        } else {
          console.warn('拓展图片: 图片URL格式未知:', imageUrl.substring(0, 50));
        }

        // 2. 先提交图片到 Midjourney 获取原始任务ID
        const taskId = Date.now().toString();
        const now = Date.now();

        setHistory((prev) => [
          {
            id: taskId,
            type: 'image',
            url: '',
            prompt: `Zoom Out ${zoomLevel}x`,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            status: 'generating',
            progress: 5,
            modelName: 'Midjourney Zoom',
            width: 0,
            height: 0,
            remoteTaskId: null,
            apiConfig: { modelId: selectedMjModelId },
            sourceNodeId: nodeId,
            startTime: now,
            durationMs: null,
          },
          ...prev,
        ]);
        const zoomPrompt = `--zoomout ${zoomLevel}`;
        const backendTask = await createBackendTask({
          type: 'image',
          modelId: selectedMjModelId,
          prompt: zoomPrompt,
          sourceImage: imageUrl,
          sourceImages: [imageUrl],
          sourceNodeId: nodeId,
          options: { action: 'zoom-out', zoomLevel },
        });

        const zoomTaskId = backendTask.remoteTaskId || backendTask.taskId;
        if (!zoomTaskId) throw new Error('未获取到ZOOM任务ID');

        setHistory((prev) =>
          prev.map((hItem) =>
            hItem.id === taskId
              ? { ...hItem, remoteTaskId: zoomTaskId, status: 'generating', progress: 20 }
              : hItem,
          ),
        );

        pollMidjourneyJob(zoomTaskId, taskId, '', '', 'fast', 0, 0);
      } catch (error) {
        console.error('拓展图片: 处理失败', error);
        setHistory((prev) => {
          const existing = prev.find(
            (h) => h.sourceNodeId === nodeId && h.prompt === `Zoom Out ${zoomLevel}x`,
          );
          if (existing) {
            return prev.map((hItem) =>
              hItem.id === existing.id
                ? { ...hItem, status: 'failed', errorMsg: (error as Error).message || '拓展失败' }
                : hItem,
            );
          }
          return prev;
        });
      }
    },
    [apiConfigs, nodesMap, pollMidjourneyJob, setHistory, setSettingsOpen],
  );

  return { handleExpandImageZoom };
};
