import { useCallback } from 'react';
import type { GraphNode } from '../../domains/types/graphTypes';
import type { HistoryItem } from '../../domains/types/historyTypes';
import type { NodeSettingsUpdate } from '../types';
import type { HistoryContextMenuState } from '../../stores/uiStateStore';
import type { ChatFile } from '../../stores/chatStore';

type Updater<T> = T | ((prev: T) => T);
type NodeAction = (...args: unknown[]) => void;

type NodeRuntime = {
  setNodes: (updater: Updater<GraphNode[]>) => void;
  addNode?: NodeAction;
  updateNodeSettings?: (nodeId: string, updates: NodeSettingsUpdate) => void;
};

type UseHistoryContextMenuActionsParams = {
  screenToWorld: (x: number, y: number) => { x: number; y: number };
  nodesMap: Map<string, GraphNode>;
  selectedNodeId: string | null;
  historyContextMenu: HistoryContextMenuState;
  setHistoryContextMenu: (updater: Updater<HistoryContextMenuState>) => void;
  nodeRuntime: NodeRuntime;
  setChatFiles: (updater: Updater<ChatFile[]>) => void;
  setIsChatOpen: (value: boolean) => void;
  isVideoUrl: (url?: string) => boolean;
  getImageDimensions: (url: string) => Promise<{ w: number; h: number }>;
};

export const useHistoryContextMenuActions = ({
  screenToWorld,
  nodesMap,
  selectedNodeId,
  historyContextMenu,
  setHistoryContextMenu,
  nodeRuntime,
  setChatFiles,
  setIsChatOpen,
  isVideoUrl,
  getImageDimensions,
}: UseHistoryContextMenuActionsParams) => {
  const resolvePreferredHistoryUrl = useCallback(
    (item: HistoryItem, imageUrl: string | null = null, imageIndex: number | null = null) => {
      const selectedIndex =
        imageIndex !== null
          ? imageIndex
          : item.selectedMjImageIndex !== undefined
            ? item.selectedMjImageIndex
            : null;

      if (selectedIndex !== null && selectedIndex >= 0) {
        return (
          imageUrl ||
          item.mjImages?.[selectedIndex] ||
          item.url ||
          item.originalUrl ||
          item.mjOriginalUrl ||
          ''
        );
      }

      return (
        imageUrl || item.url || item.originalUrl || item.mjOriginalUrl || item.mjImages?.[0] || ''
      );
    },
    [],
  );

  const handleHistoryRightClick = useCallback(
    (
      e: MouseEvent,
      item: HistoryItem,
      imageUrl: string | null = null,
      imageIndex: number | null = null,
    ) => {
      e.preventDefault();
      e.stopPropagation();
      const selectedUrl = resolvePreferredHistoryUrl(item, imageUrl, imageIndex);
      const selectedIndex =
        imageIndex !== null
          ? imageIndex
          : item.selectedMjImageIndex !== undefined
            ? item.selectedMjImageIndex
            : null;
      const menuItem = {
        ...item,
        url: selectedUrl,
        selectedMjImageIndex: selectedIndex,
      };
      const world = screenToWorld(e.clientX, e.clientY);
      setHistoryContextMenu({
        visible: true,
        x: e.clientX,
        y: e.clientY,
        worldX: world.x,
        worldY: world.y,
        item: menuItem,
      });
    },
    [resolvePreferredHistoryUrl, screenToWorld, setHistoryContextMenu],
  );

  const applyHistoryToSelectedNode = useCallback(() => {
    const item = historyContextMenu.item;
    const targetId = selectedNodeId;
    const targetNode = nodesMap.get(targetId);

    if (targetNode && targetNode.type === 'input-image' && (item.url || item.originalUrl)) {
      nodeRuntime?.setNodes?.((prev) =>
        prev.map((n) =>
          n.id === targetId
            ? { ...n, content: resolvePreferredHistoryUrl(item) || item.url || item.originalUrl }
            : n,
        ),
      );
    } else {
      alert('请先选择一个"图片输入"节点');
    }
    setHistoryContextMenu({ visible: false, x: 0, y: 0, item: null });
  }, [historyContextMenu, nodeRuntime, nodesMap, selectedNodeId, setHistoryContextMenu]);

  const sendHistoryToCanvas = useCallback(async () => {
    const item = historyContextMenu.item;
    if (!item?.url && !item?.originalUrl && !item?.mjImages?.length) return;
    const world = screenToWorld(window.innerWidth / 2, window.innerHeight / 2);

    let content = resolvePreferredHistoryUrl(item);
    if (item.type === 'video' && !isVideoUrl(content)) {
      content += (content.includes('?') ? '&' : '?') + 'force_video_display=true';
    }

    let dims;
    if (item.type === 'image') {
      try {
        const real = await getImageDimensions(content);
        if (real?.w && real?.h) {
          dims = { w: real.w, h: real.h };
        }
      } catch (e) {
        console.error('SendHistoryToCanvas getImageDimensions error', e);
      }
    }

    nodeRuntime?.addNode?.('input-image', world.x + 50, world.y + 50, null, content, dims);
    setHistoryContextMenu({ visible: false, x: 0, y: 0, item: null });
  }, [
    getImageDimensions,
    historyContextMenu,
    isVideoUrl,
    nodeRuntime,
    resolvePreferredHistoryUrl,
    screenToWorld,
    setHistoryContextMenu,
  ]);

  const sendHistoryToChat = useCallback(() => {
    const item = historyContextMenu.item;
    if (!item || !item.url) return;

    const isImage = item.type === 'image';
    const isVideo = item.type === 'video';
    const fileExt = isImage ? 'png' : isVideo ? 'mp4' : 'file';
    const mimeType = isImage ? 'image/png' : isVideo ? 'video/mp4' : 'application/octet-stream';

    const newFile = {
      name: `Generated-${item.id}.${fileExt}`,
      type: mimeType,
      content: item.url,
      isImage,
      isVideo,
      isAudio: false,
      fromHistory: true,
      fileExt,
    };

    setChatFiles((prev) => [...prev, newFile]);
    setIsChatOpen(true);
    setHistoryContextMenu({ visible: false, x: 0, y: 0, item: null });
  }, [historyContextMenu, setChatFiles, setHistoryContextMenu, setIsChatOpen]);

  const sendHistoryToPreview = useCallback(() => {
    const item = historyContextMenu.item;
    const targetUrl = resolvePreferredHistoryUrl(item);
    if (!targetUrl) return;
    nodeRuntime?.setNodes?.((prev) => {
      const previews = prev.filter((n) => n.type === 'preview');
      if (!previews.length) return prev;
      const targetId = previews[previews.length - 1].id;
      return prev.map((n) =>
        n.id === targetId
          ? { ...n, content: targetUrl, previewType: item.type === 'video' ? 'video' : 'image' }
          : n,
      );
    });
    setHistoryContextMenu({ visible: false, x: 0, y: 0, item: null });
  }, [historyContextMenu, nodeRuntime, resolvePreferredHistoryUrl, setHistoryContextMenu]);

  return {
    handleHistoryRightClick,
    applyHistoryToSelectedNode,
    sendHistoryToCanvas,
    sendHistoryToChat,
    sendHistoryToPreview,
  };
};
