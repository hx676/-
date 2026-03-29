import { useCallback, useMemo } from 'react';
import type { GraphConnection, GraphNode } from '../types/graphTypes';
import type { HistoryItem } from '../types/historyTypes';
import { getConnectionHandleId, resolveHandleId, sortConnectionsByOrder } from './connectionUtils';

type GraphReadModelInput = {
  connections: GraphConnection[];
  nodes: GraphNode[];
  nodesMap: Map<string, GraphNode>;
  history: HistoryItem[];
};

export const useGraphReadModel = ({
  connections,
  nodes,
  nodesMap,
  history,
}: GraphReadModelInput) => {
  const getImageSettings = (node: GraphNode) =>
    node.settings as
      | {
          imageUrl?: string;
          imageUrls?: string[];
          selectedImageIndex?: number | null;
        }
      | undefined;

  const connectionsByNode = useMemo(() => {
    const byNode = {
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
    const groupedConnections = new Map<string, GraphConnection[]>();

    connections.forEach((conn) => {
      const inputType = getConnectionHandleId(conn);
      const key = `${conn.to}:${inputType}`;
      const list = groupedConnections.get(key) || [];
      list.push(conn);
      groupedConnections.set(key, list);
    });

    groupedConnections.forEach((group, key) => {
      const [targetId, inputType] = key.split(':');
      const orderedConnections = sortConnectionsByOrder(group);
      if (!cache.has(targetId)) {
        cache.set(targetId, new Map());
      }
      const nodeConnections = cache.get(targetId) as Map<string, string[]>;
      if (!nodeConnections.has(inputType)) {
        nodeConnections.set(inputType, []);
      }

      orderedConnections.forEach((conn) => {
        const sourceNode = nodesMap.get(conn.from);
        if (!sourceNode) return;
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
          const settings = getImageSettings(sourceNode);
          if (Array.isArray(settings?.imageUrls) && settings.imageUrls.length > 0) {
            images = settings.imageUrls.filter(Boolean);
          } else if (settings?.imageUrl) {
            images = [settings.imageUrl];
          } else if (sourceNode.content) {
            images = [sourceNode.content];
          } else if (sourceNode.previewMjImages && sourceNode.previewMjImages.length > 0) {
            images = sourceNode.previewMjImages.filter(Boolean);
          }
        } else if (sourceNode.type === 'nine-grid-generate') {
          const settings = getImageSettings(sourceNode);
          if (Array.isArray(settings?.imageUrls) && settings.imageUrls.length > 0) {
            images = settings.imageUrls.filter(Boolean);
          } else if (settings?.selectedImageIndex != null) {
            const selected = settings.imageUrls?.[settings.selectedImageIndex];
            if (selected) images = [selected];
          }
        } else if (sourceNode.type === 'nine-grid-board') {
          const settings = getImageSettings(sourceNode);
          if (Array.isArray(settings?.imageUrls) && settings.imageUrls.length > 0) {
            images = settings.imageUrls.filter(Boolean);
          } else if (settings?.imageUrl) {
            images = [settings.imageUrl];
          }
        } else if (sourceNode.type === 'asset-batch-generate') {
          const settings = getImageSettings(sourceNode);
          if (Array.isArray(settings?.imageUrls) && settings.imageUrls.length > 0) {
            images = settings.imageUrls.filter(Boolean);
          } else if (
            settings?.selectedImageIndex != null &&
            settings.imageUrls?.[settings.selectedImageIndex]
          ) {
            images = [settings.imageUrls[settings.selectedImageIndex]];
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
          nodeConnections.get(inputType)?.push(...images);
        }
      });
    });

    return cache;
  }, [
    connections,
    nodesMap,
    nodes.length,
    history,
    nodes
      .map((n) => {
        const settings = getImageSettings(n);
        return `${n.id}:${n.type}:${n.content ? 'hasContent' : ''}:${n.selectedKeyframes?.length || 0}:${n.frames?.length || 0}:${(Array.isArray(n.selectedPreviewImages) ? n.selectedPreviewImages.join(',') : n.selectedPreviewImage) || ''}:${n.previewMjImages?.length || 0}:${settings?.imageUrl || ''}:${settings?.imageUrls?.length || 0}:${settings?.selectedImageIndex ?? ''}`;
      })
      .join('|'),
  ]);

  const getConnectedInputImages = useCallback(
    (targetNodeId: string, inputType: string = 'default') => {
      const nodeCache = connectedImagesCache.get(targetNodeId);
      if (!nodeCache) return [];
      const handleId = resolveHandleId(inputType, null);
      return nodeCache.get(handleId) || [];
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
            } else if (sourceNode.type === 'nine-grid-reference-map') {
              const text = sourceNode.settings?.outputText || '';
              if (text) texts.push(text);
            } else if (sourceNode.type === 'camera-node') {
              const outputPrompt = sourceNode.settings?.outputPrompt || '';
              if (outputPrompt) texts.push(outputPrompt);
            }
          }
        }
      });
      return texts;
    },
    [connections, nodesMap],
  );

  const getConnectedImageForInput = useCallback(
    (targetNodeId: string, inputType?: string) => {
      const images = getConnectedInputImages(targetNodeId, inputType || 'default');
      return images[0] || null;
    },
    [getConnectedInputImages],
  );

  const getConnectedSourceNodes = useCallback(
    (targetNodeId: string) => {
      const incoming = connectionsByNode.to.get(targetNodeId) || [];
      return incoming.map((conn) => nodesMap.get(conn.from)).filter(Boolean);
    },
    [connectionsByNode, nodesMap],
  );

  const getConnectedSourceNodesByType = useCallback(
    (targetNodeId: string, types: string | string[]) => {
      const typeSet = new Set(Array.isArray(types) ? types : [types]);
      return getConnectedSourceNodes(targetNodeId).filter((node) => node && typeSet.has(node.type));
    },
    [getConnectedSourceNodes],
  );

  const getConnectedSourceNodeByType = useCallback(
    (targetNodeId: string, types: string | string[]) => {
      return getConnectedSourceNodesByType(targetNodeId, types)[0] || null;
    },
    [getConnectedSourceNodesByType],
  );

  const getPrimaryInputSourceNode = useCallback(
    (targetNodeId: string, preferredInputType: string = 'default') => {
      const incoming = connectionsByNode.to.get(targetNodeId) || [];
      if (incoming.length === 0) return null;
      const preferredHandle = resolveHandleId(preferredInputType, null);
      const preferredConnections = incoming.filter(
        (conn) => getConnectionHandleId(conn) === preferredHandle,
      );
      const orderedPreferred =
        preferredConnections.length > 0 ? sortConnectionsByOrder(preferredConnections) : [];
      const fallbackOrdered = incoming.length > 0 ? sortConnectionsByOrder(incoming) : [];
      const chosen = orderedPreferred[0] || fallbackOrdered[0];
      if (!chosen) return null;
      return nodesMap.get(chosen.from) || null;
    },
    [connectionsByNode, nodesMap],
  );

  const getUpstreamNodes = useCallback(
    (targetNodeId: string, maxDepth = 2) => {
      const results: GraphNode[] = [];
      const visited = new Set([targetNodeId]);
      const queue = [{ id: targetNodeId, depth: 0 }];

      while (queue.length > 0) {
        const current = queue.shift();
        if (!current) break;
        if (current.depth >= maxDepth) continue;
        const incoming = connectionsByNode.to.get(current.id) || [];
        incoming.forEach((conn) => {
          const fromId = conn.from;
          if (visited.has(fromId)) return;
          visited.add(fromId);
          const node = nodesMap.get(fromId);
          if (node) {
            results.push(node);
          }
          queue.push({ id: fromId, depth: current.depth + 1 });
        });
      }

      return results;
    },
    [connectionsByNode, nodesMap],
  );

  const getUpstreamNodeByType = useCallback(
    (targetNodeId: string, types: string | string[], maxDepth = 2) => {
      const typeSet = new Set(Array.isArray(types) ? types : [types]);
      return (
        getUpstreamNodes(targetNodeId, maxDepth).find((node) => typeSet.has(node.type)) || null
      );
    },
    [getUpstreamNodes],
  );

  const getAdjacentNodes = useCallback(
    (nodeId: string) => {
      const adjacent = new Set<string>();
      const fromConns = connectionsByNode.from.get(nodeId) || [];
      const toConns = connectionsByNode.to.get(nodeId) || [];
      fromConns.forEach((conn) => adjacent.add(conn.to));
      toConns.forEach((conn) => adjacent.add(conn.from));
      return adjacent;
    },
    [connectionsByNode],
  );

  const getNodeById = useCallback(
    (nodeId: string) => {
      return nodesMap.get(nodeId) || null;
    },
    [nodesMap],
  );

  const getInputConnections = useCallback(
    (targetNodeId: string, inputType: string = 'default') => {
      const incoming = connectionsByNode.to.get(targetNodeId) || [];
      const handleId = resolveHandleId(inputType, null);
      const filtered = incoming.filter((conn) => getConnectionHandleId(conn) === handleId);
      return sortConnectionsByOrder(filtered);
    },
    [connectionsByNode],
  );

  const getOutputConnections = useCallback(
    (sourceNodeId: string) => {
      const outgoing = connectionsByNode.from.get(sourceNodeId) || [];
      return sortConnectionsByOrder(outgoing);
    },
    [connectionsByNode],
  );

  return {
    connectionsByNode,
    getConnectedInputImages,
    getConnectedVideoInputNode,
    getConnectedVideoAnalyzeNode,
    getConnectedTextNodes,
    getOutputConnections,
    getConnectedImageForInput,
    getConnectedSourceNodes,
    getConnectedSourceNodesByType,
    getConnectedSourceNodeByType,
    getPrimaryInputSourceNode,
    getUpstreamNodes,
    getUpstreamNodeByType,
    getAdjacentNodes,
    getNodeById,
    getInputConnections,
  };
};
