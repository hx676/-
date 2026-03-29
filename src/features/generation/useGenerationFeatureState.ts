import { useCallback, useMemo, useRef, useState, useEffect } from 'react';
import type { MutableRefObject } from 'react';
import { usePolling } from '../../hooks/usePolling';
import { useGeneration } from '../../hooks/useGeneration';
import { createPreviewSync } from '../../domains/generation/previewSync';
import type { GraphConnection, GraphNode } from '../../domains/types/graphTypes';
import type { HistoryItem } from '../../domains/types/historyTypes';
import type { ApiConfig } from '../../stores/apiConfigStore';
import type { SplitImageInfo } from '../../services/generation/providers/midjourney';
import type { ModelLibraryEntry } from '../../domains/ai/types';

type NodesUpdater = GraphNode[] | ((prev: GraphNode[]) => GraphNode[]);

type GenerationFeatureStateParams = {
  apiConfigsMap: Map<string, ApiConfig>;
  modelLibrary?: ModelLibraryEntry[];
  setSettingsOpen: (value: boolean) => void;
  nodes: GraphNode[];
  connections: GraphConnection[];
  nodesMap: Map<string, GraphNode>;
  setHistory: (updater: HistoryItem[] | ((prev: HistoryItem[]) => HistoryItem[])) => void;
  historyMap: Map<string, HistoryItem>;
  setNodes: (updater: NodesUpdater) => void;
  connectionsRef: MutableRefObject<GraphConnection[]>;
  updateShot: (nodeId: string, shotId: string, updates: Record<string, unknown>) => void;
  getConnectedImageForInput: (nodeId: string, inputType?: string) => string | null;
  splitMidjourneyImage: (imageUrl: string, ratio?: string) => Promise<SplitImageInfo[]>;
  getVideoMetadata: (url: string) => Promise<{ duration: number; w: number; h: number }>;
};

export const useGenerationFeatureState = ({
  apiConfigsMap,
  modelLibrary,
  setSettingsOpen,
  nodes,
  connections,
  nodesMap,
  setHistory,
  historyMap,
  setNodes,
  connectionsRef,
  updateShot,
  getConnectedImageForInput,
  splitMidjourneyImage,
  getVideoMetadata,
}: GenerationFeatureStateParams) => {
  const updatePreviewFromTask = useCallback(
    (
      taskId: string,
      url: string | null,
      contentType = 'image',
      sourceNodeIdOverride: string | null = null,
      mjImages: string[] | null = null,
    ) => {
      if (!url && (!mjImages || mjImages.length === 0)) return;
      let sourceNodeId = sourceNodeIdOverride || null;
      if (!sourceNodeId) {
        const historyItem = historyMap.get(taskId);
        sourceNodeId = historyItem?.sourceNodeId || null;
      }
      if (!sourceNodeId) {
        console.warn('[Tapnow] updatePreviewFromTask: 未找到 sourceNodeId for taskId:', taskId);
        return;
      }

      setTimeout(() => {
        const sourceNode = nodesMap.get(sourceNodeId as string);
        if (sourceNode && (sourceNode.type === 'gen-image' || sourceNode.type === 'gen-video')) {
          const storyboardConnections = connections.filter((c) => c.to === sourceNodeId);
          for (const conn of storyboardConnections) {
            const fromNode = nodesMap.get(conn.from);
            const storyboardNode =
              fromNode && fromNode.type === 'storyboard-node' ? fromNode : null;
            if (storyboardNode && storyboardNode.settings?.shots) {
              const generatingShot = storyboardNode.settings.shots.find(
                (s: { status?: string }) => s.status === 'generating',
              );
              if (generatingShot) {
                const finalUrl = url || (mjImages && mjImages.length > 0 ? mjImages[0] : null);
                if (finalUrl) {
                  updateShot(storyboardNode.id, generatingShot.id, {
                    image_url: finalUrl,
                    status: 'done',
                  });
                  break;
                }
              }
            }
          }
        }
      }, 0);

      const latestConnections = connectionsRef.current;
      console.log('[Tapnow] updatePreviewFromTask: 更新预览窗口', {
        taskId,
        url,
        contentType,
        sourceNodeId,
        mjImages,
        connectionsCount: latestConnections.length,
      });

      setNodes((prevNodes) => {
        const targetIds = latestConnections.filter((c) => c.from === sourceNodeId).map((c) => c.to);

        if (!targetIds.length) {
          console.warn('[Tapnow] updatePreviewFromTask: 未找到连接到预览窗口的连接', {
            sourceNodeId,
            connectionsFromSource: latestConnections.filter((c) => c.from === sourceNodeId),
            allConnections: latestConnections,
          });
          setTimeout(() => {
            const retryConnections = connectionsRef.current;
            const retryTargets = retryConnections
              .filter((c) => c.from === sourceNodeId)
              .map((c) => c.to);
            if (!retryTargets.length) return;
            setNodes((prev) =>
              prev.map((n) => {
                if (!retryTargets.includes(n.id) || n.type !== 'preview') return n;
                const newUrl = url || (mjImages && mjImages.length > 0 ? mjImages[0] : null);
                const newUrls = mjImages && mjImages.length > 0 ? mjImages : newUrl ? [newUrl] : [];
                const existingImages = n.previewMjImages || (n.content ? [n.content] : []);
                const merged = [
                  ...existingImages,
                  ...newUrls.filter((u: string) => !existingImages.includes(u)),
                ];
                return {
                  ...n,
                  content: merged[merged.length - 1] || n.content,
                  previewType: contentType,
                  previewMjImages: merged.length > 1 ? merged : mjImages,
                };
              }),
            );
          }, 80);
          return prevNodes;
        }

        return prevNodes.map((n) => {
          if (!targetIds.includes(n.id) || n.type !== 'preview') return n;
          const newUrl = url || (mjImages && mjImages.length > 0 ? mjImages[0] : null);
          const newUrls = mjImages && mjImages.length > 0 ? mjImages : newUrl ? [newUrl] : [];
          const existingImages = n.previewMjImages || (n.content ? [n.content] : []);
          const merged = [
            ...existingImages,
            ...newUrls.filter((u: string) => !existingImages.includes(u)),
          ];
          return {
            ...n,
            content: merged[merged.length - 1] || n.content,
            previewType: contentType,
            previewMjImages: merged.length > 1 ? merged : mjImages,
          };
        });
      });
    },
    [connections, connectionsRef, historyMap, nodesMap, setNodes, updateShot],
  );

  const storyboardTaskMapRef = useRef(new Map());

  const previewSync = useMemo(
    () =>
      createPreviewSync({
        updatePreviewFromTask,
        updateShot,
        storyboardTaskMapRef,
      }),
    [updatePreviewFromTask, updateShot],
  );

  const { pollVeoJob, pollSoraJob, pollMidjourneyJob, pollImageTask } = usePolling({
    setHistory,
    setNodes,
    updatePreviewFromTask,
    updateShot,
    getVideoMetadata,
    historyMap,
    storyboardTaskMapRef,
    splitMidjourneyImage,
    previewSync,
  });

  const { startGeneration } = useGeneration({
    apiConfigsMap,
    modelLibrary,
    setSettingsOpen,
    nodes,
    connections,
    nodesMap,
    setHistory,
    historyMap,
    setNodes,
    pollMidjourneyJob,
    pollImageTask,
    pollVeoJob,
    pollSoraJob,
    getConnectedImageForInput,
    polling: { pollMidjourneyJob, pollImageTask, pollVeoJob, pollSoraJob },
    storyboardTaskMapRef,
    previewSync,
  });

  const [nodeTimers, setNodeTimers] = useState<Record<string, number>>({});
  const lastNodeTimersSignatureRef = useRef('');

  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      const activeTasks = historyMap
        ? Array.from(historyMap.values()).filter(
            (h) => h.sourceNodeId && h.status === 'generating' && h.startTime,
          )
        : [];

      const newTimers: Record<string, number> = {};
      activeTasks.forEach((task) => {
        const elapsed = Math.floor((now - (task.startTime || 0)) / 100);
        newTimers[task.sourceNodeId as string] = elapsed / 10;
      });

      const nextSignature = JSON.stringify(newTimers);
      if (nextSignature !== lastNodeTimersSignatureRef.current) {
        lastNodeTimersSignatureRef.current = nextSignature;
        setNodeTimers(newTimers);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [historyMap]);

  return {
    startGeneration,
    pollVeoJob,
    pollSoraJob,
    pollMidjourneyJob,
    pollImageTask,
    updatePreviewFromTask,
    previewSync,
    storyboardTaskMapRef,
    nodeTimers,
  };
};
