import { useCallback, useMemo } from 'react';
import type { GraphConnection, GraphNode } from '../domains/types/graphTypes';
import type { HistoryItem } from '../domains/types/historyTypes';

type UseNodeConnectionsParams = {
  connections: GraphConnection[];
  nodesMap: Map<string, GraphNode>;
  history: HistoryItem[];
};

export const useNodeConnections = ({
  connections,
  nodesMap,
  history,
}: UseNodeConnectionsParams) => {
  const connectionsByNode = useMemo(() => {
    const byNode: {
      to: Map<string, GraphConnection[]>;
      from: Map<string, GraphConnection[]>;
    } = {
      to: new Map<string, GraphConnection[]>(),
      from: new Map<string, GraphConnection[]>(),
    };
    connections.forEach((conn) => {
      if (!byNode.to.has(conn.to)) {
        byNode.to.set(conn.to, []);
      }
      byNode.to.get(conn.to).push(conn);

      if (!byNode.from.has(conn.from)) {
        byNode.from.set(conn.from, []);
      }
      byNode.from.get(conn.from).push(conn);
    });
    return byNode;
  }, [connections]);

  const connectedImagesCache = useMemo(() => {
    const cache = new Map<string, Map<string, string[]>>();
    connections.forEach((conn) => {
      const inputType = conn.inputType || 'default';
      if (!cache.has(conn.to)) {
        cache.set(conn.to, new Map<string, string[]>());
      }
      const nodeConnections = cache.get(conn.to);
      if (!nodeConnections.has(inputType)) {
        nodeConnections.set(inputType, []);
      }
      const sourceNode = nodesMap.get(conn.from);
      if (sourceNode) {
        let images: string[] = [];
        if (sourceNode.type === 'video-input') {
          const selected =
            sourceNode.selectedKeyframes && sourceNode.selectedKeyframes.length > 0
              ? sourceNode.selectedKeyframes.map((f) => f.url)
              : [];
          if (selected.length > 0) {
            images = selected;
          } else if (sourceNode.frames && sourceNode.frames.length > 0) {
            images = [sourceNode.frames[0].url];
          }
        } else if (sourceNode.type === 'input-image' && sourceNode.content) {
          images = [sourceNode.content];
        } else if (sourceNode.type === 'preview') {
          if (Array.isArray(sourceNode.selectedPreviewImages) && sourceNode.selectedPreviewImages.length > 0) {
            images = sourceNode.selectedPreviewImages.filter(Boolean);
          } else if (sourceNode.selectedPreviewImage) {
            images = [sourceNode.selectedPreviewImage];
          } else if (sourceNode.content) {
            images = [sourceNode.content];
          } else if (sourceNode.previewMjImages && sourceNode.previewMjImages.length > 0) {
            images = [sourceNode.previewMjImages[0]];
          }
        } else if (sourceNode.type === 'grsai-image') {
          if (Array.isArray(sourceNode.settings?.imageUrls) && sourceNode.settings.imageUrls.length > 0) {
            images = sourceNode.settings.imageUrls.filter(Boolean);
          } else if (sourceNode.settings?.imageUrl) {
            images = [sourceNode.settings.imageUrl];
          } else if (sourceNode.content) {
            images = [sourceNode.content];
          } else if (sourceNode.previewMjImages && sourceNode.previewMjImages.length > 0) {
            images = sourceNode.previewMjImages.filter(Boolean);
          }
        } else if (sourceNode.type === 'nine-grid-generate') {
          if (Array.isArray(sourceNode.settings?.imageUrls) && sourceNode.settings.imageUrls.length > 0) {
            images = sourceNode.settings.imageUrls.filter(Boolean);
          } else if (sourceNode.settings?.selectedImageIndex != null) {
            const selected = sourceNode.settings?.imageUrls?.[sourceNode.settings.selectedImageIndex];
            if (selected) images = [selected];
          }
        } else if (sourceNode.type === 'nine-grid-board') {
          if (Array.isArray(sourceNode.settings?.imageUrls) && sourceNode.settings.imageUrls.length > 0) {
            images = sourceNode.settings.imageUrls.filter(Boolean);
          } else if (sourceNode.settings?.imageUrl) {
            images = [sourceNode.settings.imageUrl];
          }
        } else if (sourceNode.type === 'asset-batch-generate') {
          if (Array.isArray(sourceNode.settings?.imageUrls) && sourceNode.settings.imageUrls.length > 0) {
            images = sourceNode.settings.imageUrls.filter(Boolean);
          } else if (
            sourceNode.settings?.selectedImageIndex != null &&
            sourceNode.settings?.imageUrls?.[sourceNode.settings.selectedImageIndex]
          ) {
            images = [sourceNode.settings.imageUrls[sourceNode.settings.selectedImageIndex]];
          }
        } else if (sourceNode.type === 'gen-image' || sourceNode.type === 'gen-video') {
          const nodeHistory = history.filter(
            (h) => h.sourceNodeId === sourceNode.id && h.status === 'completed',
          );
          if (nodeHistory.length > 0) {
            const latestResult = nodeHistory[nodeHistory.length - 1];
            if (latestResult.mjImages && latestResult.mjImages.length > 0) {
              images = [...latestResult.mjImages];
            } else if (latestResult.resultUrl) {
              images = [latestResult.resultUrl];
            } else if (latestResult.resultUrls && latestResult.resultUrls.length > 0) {
              images = latestResult.resultUrls;
            }
          }
        }
        if (images.length > 0) {
          nodeConnections.get(inputType).push(...images);
        }
      }
    });
    return cache;
  }, [connections, nodesMap, history]);

  const getConnectedInputImages = useCallback(
    (targetNodeId: string, inputType = 'default') => {
      const nodeCache = connectedImagesCache.get(targetNodeId);
      if (!nodeCache) return [];
      return nodeCache.get(inputType) || [];
    },
    [connectedImagesCache],
  );

  const connectedVideoInputCache = useMemo(() => {
    const cache = new Map<string, GraphNode>();
    connections.forEach((conn) => {
      if (!cache.has(conn.to)) {
        const sourceNode = nodesMap.get(conn.from);
        if (sourceNode && sourceNode.type === 'video-input') {
          cache.set(conn.to, sourceNode);
        }
      }
    });
    return cache;
  }, [connections, nodesMap]);

  const getConnectedVideoInputNode = useCallback(
    (targetNodeId: string) => {
      return connectedVideoInputCache.get(targetNodeId) || null;
    },
    [connectedVideoInputCache],
  );

  const getConnectedVideoAnalyzeNode = useCallback(
    (targetNodeId: string) => {
      for (const conn of connections) {
        if (conn.to === targetNodeId) {
          const sourceNode = nodesMap.get(conn.from);
          if (sourceNode && sourceNode.type === 'video-analyze') {
            return sourceNode;
          }
        }
      }
      return null;
    },
    [connections, nodesMap],
  );

  const getConnectedTextNodes = useCallback(
    (targetNodeId: string) => {
      const texts: string[] = [];
      connections.forEach((conn) => {
        if (conn.to === targetNodeId) {
          const sourceNode = nodesMap.get(conn.from);
            if (sourceNode) {
              if (sourceNode.type === 'text-node') {
                const text = sourceNode.settings?.text || '';
                if (text) texts.push(text);
              } else if (sourceNode.type === 'novel-input') {
                const text = sourceNode.settings?.content || '';
                if (text) texts.push(text);
              } else if (sourceNode.type === 'script-beat') {
                const text = sourceNode.settings?.outputText || '';
                if (text) texts.push(text);
            } else if (sourceNode.type === 'element-extract') {
              const text = sourceNode.settings?.outputText || '';
              if (text) texts.push(text);
            } else if (sourceNode.type === 'intelligent-episode') {
              const text = sourceNode.settings?.outputText || '';
              if (text) texts.push(text);
            } else if (sourceNode.type === 'episode-splitter') {
              const text = sourceNode.settings?.outputText || '';
              if (text) texts.push(text);
            } else if (sourceNode.type === 'asset-splitter') {
              const text = sourceNode.settings?.outputText || '';
              if (text) texts.push(text);
            } else if (sourceNode.type === 'nine-grid-splitter') {
              const text = sourceNode.settings?.outputText || '';
              if (text) texts.push(text);
            } else if (sourceNode.type === 'camera-node') {
              const text = sourceNode.settings?.outputPrompt || '';
              if (text) texts.push(text);
            }
          }
        }
      });
      return texts;
    },
    [connections, nodesMap],
  );

  const connectedImageForInputCache = useMemo(() => {
    const cache = new Map<string, string>();
    connections.forEach((conn) => {
      const inputType = conn.inputType || 'default';
      const key = `${conn.to}:${inputType}`;
      if (!cache.has(key)) {
        const sourceNode = nodesMap.get(conn.from);
        if (sourceNode) {
          let imageUrl = null;
          if (sourceNode.type === 'video-input') {
            const selected =
              sourceNode.selectedKeyframes && sourceNode.selectedKeyframes.length > 0
                ? sourceNode.selectedKeyframes[0].url
                : null;
            if (selected) {
              imageUrl = selected;
            } else if (sourceNode.frames && sourceNode.frames[0]) {
              imageUrl = sourceNode.frames[0].url;
            }
          } else if (sourceNode.type === 'input-image' && sourceNode.content) {
            imageUrl = sourceNode.content;
          } else if (sourceNode.type === 'preview') {
            if (
              Array.isArray(sourceNode.selectedPreviewImages) &&
              sourceNode.selectedPreviewImages.length > 0 &&
              sourceNode.selectedPreviewImages[0]
            ) {
              imageUrl = sourceNode.selectedPreviewImages[0];
            } else if (sourceNode.selectedPreviewImage) {
              imageUrl = sourceNode.selectedPreviewImage;
            } else if (sourceNode.content) {
              imageUrl = sourceNode.content;
            } else if (sourceNode.previewMjImages && sourceNode.previewMjImages.length > 0) {
              imageUrl = sourceNode.previewMjImages[0];
            }
          } else if (sourceNode.type === 'grsai-image') {
            if (Array.isArray(sourceNode.settings?.imageUrls) && sourceNode.settings.imageUrls[0]) {
              imageUrl = sourceNode.settings.imageUrls[0];
            } else if (sourceNode.settings?.imageUrl) {
              imageUrl = sourceNode.settings.imageUrl;
            } else if (sourceNode.content) {
              imageUrl = sourceNode.content;
            } else if (sourceNode.previewMjImages && sourceNode.previewMjImages[0]) {
              imageUrl = sourceNode.previewMjImages[0];
            }
          } else if (sourceNode.type === 'nine-grid-generate') {
            if (Array.isArray(sourceNode.settings?.imageUrls) && sourceNode.settings.imageUrls[0]) {
              imageUrl = sourceNode.settings.imageUrls[0];
            } else if (
              sourceNode.settings?.selectedImageIndex != null &&
              sourceNode.settings?.imageUrls?.[sourceNode.settings.selectedImageIndex]
            ) {
              imageUrl = sourceNode.settings.imageUrls[sourceNode.settings.selectedImageIndex];
            }
          } else if (sourceNode.type === 'nine-grid-board') {
            if (Array.isArray(sourceNode.settings?.imageUrls) && sourceNode.settings.imageUrls[0]) {
              imageUrl = sourceNode.settings.imageUrls[0];
            } else if (sourceNode.settings?.imageUrl) {
              imageUrl = sourceNode.settings.imageUrl;
            }
          } else if (sourceNode.type === 'asset-batch-generate') {
            if (Array.isArray(sourceNode.settings?.imageUrls) && sourceNode.settings.imageUrls[0]) {
              imageUrl = sourceNode.settings.imageUrls[0];
            } else if (
              sourceNode.settings?.selectedImageIndex != null &&
              sourceNode.settings?.imageUrls?.[sourceNode.settings.selectedImageIndex]
            ) {
              imageUrl = sourceNode.settings.imageUrls[sourceNode.settings.selectedImageIndex];
            }
          }
          if (imageUrl) {
            cache.set(key, imageUrl);
          }
        }
      }
    });
    return cache;
  }, [connections, nodesMap]);

  const getConnectedImageForInput = useCallback(
    (targetNodeId: string, inputType?: string) => {
      const key = `${targetNodeId}:${inputType || 'default'}`;
      return connectedImageForInputCache.get(key) || null;
    },
    [connectedImageForInputCache],
  );

  return {
    connectionsByNode,
    getConnectedInputImages,
    getConnectedVideoInputNode,
    getConnectedVideoAnalyzeNode,
    getConnectedTextNodes,
    getConnectedImageForInput,
  };
};
