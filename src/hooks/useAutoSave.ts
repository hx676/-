import { useEffect, useRef } from 'react';
import type { GraphNode, GraphNodeByType } from '../domains/types/graphTypes';
import type { HistoryItem } from '../domains/types/historyTypes';
import type { SplitImageInfo } from '../services/generation/providers/midjourney';
import type { NodeSettingsUpdate } from '../nodes/types';

type Updater<T> = T | ((prev: T) => T);

type UseAutoSaveParams = {
  nodes: GraphNode[];
  getConnectedInputImages: (nodeId: string, inputType?: string) => string[];
  updateNodeSettings: (nodeId: string, updates: NodeSettingsUpdate) => void;
  isVideoUrl: (url?: string) => boolean;
  history: HistoryItem[];
  setHistory: (updater: Updater<HistoryItem[]>) => void;
  splitMidjourneyImage: (url: string, ratio?: string) => Promise<SplitImageInfo[]>;
};

export const useAutoSave = ({
  nodes,
  getConnectedInputImages,
  updateNodeSettings,
  isVideoUrl,
  history,
  setHistory,
  splitMidjourneyImage,
}: UseAutoSaveParams) => {
  const autoSaveProcessingRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const localSaveNodes = nodes.filter(
      (n): n is GraphNodeByType<'local-save'> => n.type === 'local-save' && n.settings?.autoSave,
    );
    if (localSaveNodes.length === 0) return;

    localSaveNodes.forEach(async (node) => {
      const connectedImgs = getConnectedInputImages(node.id);
      if (connectedImgs.length === 0) return;

      const lastSavedUrls = node.settings?.lastSavedUrls || [];
      const newImages = connectedImgs.filter((img) => !lastSavedUrls.includes(img));

      if (newImages.length === 0) return;

      const processKey = `${node.id}-${newImages.join(',')}`;
      if (autoSaveProcessingRef.current.has(processKey)) return;
      autoSaveProcessingRef.current.add(processKey);

      setTimeout(async () => {
        try {
          updateNodeSettings(node.id, {
            lastSaved: new Date().toISOString(),
            savedFiles: newImages.map((url, index) => ({ url, index })),
            lastSavedUrls: [...connectedImgs],
            serverStatus: 'connected',
          });
        } catch (err) {
          console.error('自动保存失败:', err);
        } finally {
          autoSaveProcessingRef.current.delete(processKey);
        }
      }, 1000);
    });
  }, [getConnectedInputImages, isVideoUrl, nodes, updateNodeSettings]);

  const splittingRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    history.forEach((item) => {
      if (
        item.mjNeedsSplit &&
        item.mjOriginalUrl &&
        item.apiConfig?.modelId?.includes('mj') &&
        item.status === 'completed'
      ) {
        if (splittingRef.current.has(item.id)) {
          return;
        }
        splittingRef.current.add(item.id);

        setTimeout(() => {
          let ratio = item.mjRatio || '1:1';
          if (item.prompt && item.prompt.includes('--ar ')) {
            const arMatch = item.prompt.match(/--ar\s+([\d:]+)/);
            if (arMatch && arMatch[1]) {
              ratio = arMatch[1];
            }
          }

          console.log(`Midjourney: 开始重新切割图片，任务ID: ${item.id}, 比例: ${ratio}`);

          splitMidjourneyImage(item.mjOriginalUrl, ratio)
            .then((splitImages) => {
              const imageUrls = splitImages.map((img) => img.url);
              const firstUrl = splitImages[0]?.url || '';

              setHistory((prev) =>
                prev.map((hItem) =>
                  hItem.id === item.id
                    ? {
                        ...hItem,
                        mjImages: imageUrls,
                        url: firstUrl,
                        selectedMjImageIndex: 0,
                        mjRatio: ratio,
                        mjNeedsSplit: false,
                        mjImageInfo: splitImages.map((img) => ({
                          width: img.width,
                          height: img.height,
                          ratio: img.ratio,
                        })),
                      }
                    : hItem,
                ),
              );

              splittingRef.current.delete(item.id);
              console.log(`Midjourney: 重新切割完成，任务ID: ${item.id}`);
            })
            .catch((err) => {
              console.error('Midjourney: 重新切割图片失败:', err);
              splittingRef.current.delete(item.id);
              setHistory((prev) =>
                prev.map((hItem) =>
                  hItem.id === item.id ? { ...hItem, mjNeedsSplit: true } : hItem,
                ),
              );
            });
        }, 500);
      }
    });
  }, [history, setHistory, splitMidjourneyImage]);
};
