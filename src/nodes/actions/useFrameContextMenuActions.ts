import { useCallback } from 'react';
import type { GraphNode } from '../../domains/types/graphTypes';
import type { FrameContextMenuState } from '../../stores/uiStateStore';
import type { ChatFile } from '../../stores/chatStore';
import type { NodeSettingsUpdate } from '../types';

type Updater<T> = T | ((prev: T) => T);
type NodeAction = (...args: unknown[]) => void;

type NodeRuntime = {
  setNodes: (updater: Updater<GraphNode[]>) => void;
  addNode?: NodeAction;
  updateNodeSettings?: (nodeId: string, updates: NodeSettingsUpdate) => void;
};

type UseFrameContextMenuActionsParams = {
  screenToWorld: (x: number, y: number) => { x: number; y: number };
  nodesMap: Map<string, GraphNode>;
  selectedNodeId: string | null;
  selectedNodeIdRef: { current: string | null };
  selectedNodeIdsRef: { current: Set<string> };
  frameContextMenu: FrameContextMenuState;
  setFrameContextMenu: (updater: Updater<FrameContextMenuState>) => void;
  nodeRuntime: NodeRuntime;
  setChatFiles: (updater: Updater<ChatFile[]>) => void;
  setIsChatOpen: (value: boolean) => void;
  getImageDimensions: (url: string) => Promise<{ w: number; h: number }>;
};

export const useFrameContextMenuActions = ({
  screenToWorld,
  nodesMap,
  selectedNodeId,
  selectedNodeIdRef,
  selectedNodeIdsRef,
  frameContextMenu,
  setFrameContextMenu,
  nodeRuntime,
  setChatFiles,
  setIsChatOpen,
  getImageDimensions,
}: UseFrameContextMenuActionsParams) => {
  const openFrameContextMenu = useCallback(
    (e: MouseEvent, nodeId: string, frame: Record<string, unknown>) => {
      e.preventDefault();
      e.stopPropagation();
      setFrameContextMenu({ visible: true, x: e.clientX, y: e.clientY, nodeId, frame });
    },
    [setFrameContextMenu],
  );

  const closeFrameContextMenu = useCallback(() => {
    setFrameContextMenu({ visible: false, x: 0, y: 0, nodeId: null, frame: null });
  }, [setFrameContextMenu]);

  const sendFrameToChat = useCallback(() => {
    const frame = frameContextMenu.frame as { url?: string; time?: number } | null;
    const frameUrl = typeof frame?.url === 'string' ? frame.url : null;
    if (!frameUrl) return;
    const frameTime = typeof frame?.time === 'number' ? frame.time : 0;
    const newFile = {
      name: `Frame-${frameTime.toFixed(2)}s.png`,
      type: 'image/png',
      content: frameUrl,
      isImage: true,
      isVideo: false,
      isAudio: false,
      fromHistory: true,
      fileExt: 'png',
    };
    setChatFiles((prev) => [...prev, newFile]);
    setIsChatOpen(true);
    closeFrameContextMenu();
  }, [closeFrameContextMenu, frameContextMenu, setChatFiles, setIsChatOpen]);

  const sendFrameToCanvas = useCallback(async () => {
    const frame = frameContextMenu.frame as { url?: string } | null;
    const frameUrl = typeof frame?.url === 'string' ? frame.url : null;
    if (!frameUrl) return;
    const world = screenToWorld(window.innerWidth / 2, window.innerHeight / 2);
    let dims;
    try {
      const real = await getImageDimensions(frameUrl);
      if (real?.w && real?.h) dims = { w: real.w, h: real.h };
    } catch (error) {
      console.warn('读取帧尺寸失败:', error);
    }
    nodeRuntime?.addNode?.('input-image', world.x + 50, world.y + 50, null, frameUrl, dims);
    closeFrameContextMenu();
  }, [closeFrameContextMenu, frameContextMenu, getImageDimensions, nodeRuntime, screenToWorld]);

  const sendFrameToPreview = useCallback(() => {
    const frame = frameContextMenu.frame as { url?: string } | null;
    const frameUrl = typeof frame?.url === 'string' ? frame.url : null;
    if (!frameUrl) return;
    nodeRuntime?.setNodes?.((prev) => {
      const selectedId = selectedNodeIdRef.current;
      const selectedIds = selectedNodeIdsRef.current;
      const previews = prev.filter((n) => n.type === 'preview');
      if (!previews.length) return prev;

      let targetId = null;
      if (selectedId) {
        const selectedPreview = previews.find((p) => p.id === selectedId);
        if (selectedPreview) targetId = selectedPreview.id;
      }
      if (!targetId && selectedIds && selectedIds.size > 0) {
        const selectedPreview = previews.find((p) => selectedIds.has(p.id));
        if (selectedPreview) targetId = selectedPreview.id;
      }
      if (!targetId) {
        targetId = previews[previews.length - 1].id;
      }

      return prev.map((n) =>
        n.id === targetId ? { ...n, content: frameUrl, previewType: 'image' } : n,
      );
    });
    closeFrameContextMenu();
  }, [closeFrameContextMenu, frameContextMenu, nodeRuntime, selectedNodeIdRef, selectedNodeIdsRef]);

  const applyFrameToSelectedNode = useCallback(() => {
    const frame = frameContextMenu.frame as { url?: string } | null;
    const frameUrl = typeof frame?.url === 'string' ? frame.url : null;
    if (!frameUrl) return;
    const targetId = selectedNodeId;
    const targetNode = nodesMap.get(targetId);
    if (targetNode && targetNode.type === 'input-image') {
      nodeRuntime?.setNodes?.((prev) =>
        prev.map((n) => (n.id === targetId ? { ...n, content: frameUrl } : n)),
      );
    } else {
      alert('请先选择一个"图片输入"节点');
    }
    closeFrameContextMenu();
  }, [closeFrameContextMenu, frameContextMenu, nodeRuntime, nodesMap, selectedNodeId]);

  return {
    openFrameContextMenu,
    closeFrameContextMenu,
    sendFrameToChat,
    sendFrameToCanvas,
    sendFrameToPreview,
    applyFrameToSelectedNode,
  };
};
