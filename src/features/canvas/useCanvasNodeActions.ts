import { useCallback } from 'react';
import type { MutableRefObject } from 'react';
import type { GraphConnection, GraphNode } from '../../domains/types/graphTypes';
import type { NodeType } from '../../nodes/types';
import { getNodeSpec } from '../../nodes/registry';
import { DEFAULT_INTELLIGENT_EPISODE_TEMPLATE } from '../../domains/prompts/intelligentEpisodePrompt';
import { DEFAULT_EXTRACT_ASSETS_TEMPLATE } from '../../domains/prompts/extractAssetsPrompt';
import { DEFAULT_SCRIPT_BEAT_TEMPLATE } from '../../domains/prompts/scriptBeatPrompt';
import {
  appendConnectionWithPolicy,
  removeConnectionWithOrder,
} from '../../domains/graph/connectionUtils';
import { normalizeGraphConnection } from '../../domains/graph/graphAdapter';
import type { ApiConfig } from '../../stores/apiConfigStore';

type NodesUpdater = GraphNode[] | ((prev: GraphNode[]) => GraphNode[]);
type ConnectionsUpdater = GraphConnection[] | ((prev: GraphConnection[]) => GraphConnection[]);

type CanvasNodeActionsParams = {
  apiConfigs: ApiConfig[];
  connections: GraphConnection[];
  nodesMap: Map<string, GraphNode>;
  nodesRef: MutableRefObject<GraphNode[]>;
  selectedNodeIdRef: MutableRefObject<string | null>;
  selectedNodeIdsRef: MutableRefObject<Set<string>>;
  setNodes: (updater: NodesUpdater) => void;
  setConnections: (updater: ConnectionsUpdater) => void;
  setContextMenu: (updater: unknown) => void;
  isVideoUrl: (url?: string) => boolean;
};

export const useCanvasNodeActions = ({
  apiConfigs,
  connections,
  nodesMap,
  nodesRef,
  selectedNodeIdRef,
  selectedNodeIdsRef,
  setNodes,
  setConnections,
  setContextMenu,
  isVideoUrl,
}: CanvasNodeActionsParams) => {
  const disconnectConnection = useCallback(
    (connectionId: string) => {
      setConnections((prev) => removeConnectionWithOrder(prev, connectionId));
    },
    [setConnections],
  );

  const connectNodes = useCallback(
    (from: string, to: string, inputType = 'default') => {
      if (!from || !to) return;
      setConnections((prev) => {
        const edge = normalizeGraphConnection({
          id: `edge-${Date.now()}`,
          source: from,
          target: to,
          from,
          to,
          sourceHandle: 'default',
          targetHandle: inputType,
          inputType: inputType !== 'default' ? inputType : undefined,
        });
        const targetNode = nodesMap.get(to) || null;
        return appendConnectionWithPolicy(prev, edge, targetNode);
      });
    },
    [nodesMap, setConnections],
  );

  // 功能1：批量下载选中的图片/视频节点
  const handleBatchDownload = useCallback(async () => {
    // 使用ref获取最新的状态，避免闭包问题
    const currentNodes = nodesRef.current;
    const currentSelectedId = selectedNodeIdRef.current;
    const currentSelectedIds = selectedNodeIdsRef.current;

    const selectedNodes = currentNodes.filter(
      (node) =>
        (currentSelectedId === node.id ||
          (currentSelectedIds && currentSelectedIds.has(node.id))) &&
        (node.type === 'input-image' || node.type === 'video-input' || node.type === 'preview') &&
        node.content,
    );

    if (selectedNodes.length === 0) {
      alert('请先选择要下载的图片或视频节点');
      return;
    }

    for (const node of selectedNodes) {
      try {
        const url = node.content;
        // 检查URL是否有效
        if (!url || typeof url !== 'string') {
          console.warn(`节点 ${node.id} 的内容URL无效:`, url);
          continue;
        }
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        const blob = await response.blob();
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;

        // 判断文件扩展名：对于预览窗口，根据previewType判断；对于其他节点，根据URL或节点类型判断
        let extension = '.png';
        if (node.type === 'preview') {
          // 预览窗口：根据previewType判断
          if (node.previewType === 'video') {
            extension = '.mp4';
          } else {
            extension = isVideoUrl(url) ? '.mp4' : '.png';
          }
        } else if (node.type === 'video-input') {
          extension = '.mp4';
        } else {
          extension = isVideoUrl(url) ? '.mp4' : '.png';
        }

        const filename = `${node.id}${extension}`;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(blobUrl);
        // 添加小延迟避免浏览器阻止多个下载
        await new Promise((resolve) => setTimeout(resolve, 100));
      } catch (error) {
        console.error(`下载节点 ${node.id} 失败:`, error);
        // 不中断其他节点的下载，继续处理下一个
      }
    }
  }, [isVideoUrl, nodesRef, selectedNodeIdRef, selectedNodeIdsRef]);

  // --- 节点操作 ---
  const addNode = useCallback(
    (
      type: NodeType,
      worldX: number,
      worldY: number,
      sourceId?: string,
      initialContent?: string,
      initialDimensions?: { w: number; h: number } | null,
      targetId?: string,
      inputType?: string,
    ) => {
      const spec = getNodeSpec(type);
      const defaultSize = spec?.defaultSize || { w: 260, h: 260 };
      const uniqueId = `node-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const createdDefaultData = spec?.createDefaultData
        ? spec.createDefaultData({ apiConfigs, localCacheServerUrl: '', initialContent })
        : undefined;
      const defaultData =
        type === 'script-beat' && createdDefaultData
          ? { ...createdDefaultData, promptTemplate: DEFAULT_SCRIPT_BEAT_TEMPLATE }
          : type === 'intelligent-episode' && createdDefaultData
            ? { ...createdDefaultData, promptTemplate: DEFAULT_INTELLIGENT_EPISODE_TEMPLATE }
            : type === 'extract-characters-scenes' && createdDefaultData
              ? { ...createdDefaultData, promptTemplate: DEFAULT_EXTRACT_ASSETS_TEMPLATE }
              : createdDefaultData;

      const newNode = {
        id: uniqueId,
        type,
        x: worldX - defaultSize.w / 2,
        y: worldY - defaultSize.h / 2,
        position: { x: worldX - defaultSize.w / 2, y: worldY - defaultSize.h / 2 },
        data: {},
        width: defaultSize.w,
        height: defaultSize.h,
        content: initialContent,
        ...(initialDimensions ? { dimensions: initialDimensions } : {}),
        ...(defaultData ? { settings: defaultData } : {}),
      } as GraphNode;
      const targetHandleSpec = spec?.handles?.find((handle) => handle.kind === 'target') || null;
      const sourceHandleSpec = spec?.handles?.find((handle) => handle.kind === 'source') || null;
      setNodes((prev) => [...prev, newNode]);
      // 从输出端口连接到新节点（原有逻辑）
      if (sourceId && targetHandleSpec) {
        setConnections((prev) => {
          const edge = normalizeGraphConnection({
            id: `edge-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            source: sourceId,
            target: newNode.id,
            from: sourceId,
            to: newNode.id,
            sourceHandle: 'default',
            targetHandle: targetHandleSpec.id,
            inputType: targetHandleSpec.id !== 'default' ? targetHandleSpec.id : undefined,
          });
          return appendConnectionWithPolicy(prev, edge, newNode);
        });
      }
      // 从输入端口连接到新节点（反向连接）
      if (targetId && sourceHandleSpec) {
        setConnections((prev) => {
          const edge = normalizeGraphConnection({
            id: `edge-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            source: newNode.id,
            target: targetId,
            from: newNode.id,
            to: targetId,
            sourceHandle: sourceHandleSpec.id,
            targetHandle: inputType || 'default',
            inputType: inputType && inputType !== 'default' ? inputType : undefined,
          });
          const targetNode = nodesMap.get(targetId) || null;
          return appendConnectionWithPolicy(prev, edge, targetNode);
        });
      }
      setContextMenu((prev: { visible?: boolean }) => ({ ...prev, visible: false }));
    },
    [apiConfigs, setNodes, setConnections, setContextMenu],
  );

  // 获取连接的 gen-image 或 gen-video 节点（用于 storyboard-node 节点）
  const getConnectedGenNodes = useCallback(
    (sourceNodeId: string) => {
      const genNodes: GraphNode[] = [];
      for (const conn of connections) {
        if (conn.from === sourceNodeId) {
          const targetNode = nodesMap.get(conn.to);
          if (targetNode && (targetNode.type === 'gen-image' || targetNode.type === 'gen-video')) {
            genNodes.push(targetNode);
          }
        }
      }
      return genNodes;
    },
    [connections, nodesMap],
  );

  return {
    disconnectConnection,
    connectNodes,
    handleBatchDownload,
    addNode,
    getConnectedGenNodes,
  };
};
