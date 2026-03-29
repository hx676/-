import { useCallback } from 'react';
import type { GraphNode } from '../../domains/types/graphTypes';
import type { NodeSettingsUpdate } from '../types';
import type { PreviewContextMenuItem, PreviewContextMenuState } from '../../stores/uiStateStore';
import type { ChatFile } from '../../stores/chatStore';

type Updater<T> = T | ((prev: T) => T);
type NodeAction = (...args: unknown[]) => void;

type NodeRuntime = {
  setNodes: (updater: Updater<GraphNode[]>) => void;
  addNode?: NodeAction;
  updateNodeSettings?: (nodeId: string, updates: NodeSettingsUpdate) => void;
};

type UsePreviewContextMenuActionsParams = {
  screenToWorld: (x: number, y: number) => { x: number; y: number };
  previewContextMenu: PreviewContextMenuState;
  setPreviewContextMenu: (updater: Updater<PreviewContextMenuState>) => void;
  nodeRuntime: NodeRuntime;
  setChatFiles: (updater: Updater<ChatFile[]>) => void;
  setIsChatOpen: (value: boolean) => void;
  getImageDimensions: (url: string) => Promise<{ w: number; h: number }>;
};

export const usePreviewContextMenuActions = ({
  screenToWorld,
  previewContextMenu,
  setPreviewContextMenu,
  nodeRuntime,
  setChatFiles,
  setIsChatOpen,
  getImageDimensions,
}: UsePreviewContextMenuActionsParams) => {
  const handlePreviewRightClick = useCallback(
    (e: MouseEvent, item: PreviewContextMenuItem | null) => {
      if (!item) return;
      e.preventDefault();
      e.stopPropagation();
      setPreviewContextMenu({ visible: true, x: e.clientX, y: e.clientY, item });
    },
    [setPreviewContextMenu],
  );

  const closePreviewContextMenu = useCallback(() => {
    setPreviewContextMenu({ visible: false, x: 0, y: 0, item: null });
  }, [setPreviewContextMenu]);

  const sendPreviewToChat = useCallback(() => {
    const item = previewContextMenu.item;
    if (!item?.url) return;
    const isImage = item.type !== 'video';
    const isVideo = item.type === 'video';
    const fileExt = isImage ? 'png' : 'mp4';
    const mimeType = isImage ? 'image/png' : 'video/mp4';
    const newFile = {
      name: `Preview-${Date.now()}.${fileExt}`,
      type: mimeType,
      content: item.url,
      isImage,
      isVideo,
      isAudio: false,
      fileExt,
    };
    setChatFiles((prev) => [...prev, newFile]);
    setIsChatOpen(true);
    closePreviewContextMenu();
  }, [closePreviewContextMenu, previewContextMenu, setChatFiles, setIsChatOpen]);

  const sendPreviewToCanvas = useCallback(async () => {
    const item = previewContextMenu.item;
    if (!item?.url) return;
    const world = screenToWorld(window.innerWidth / 2, window.innerHeight / 2);
    let dims = { w: 512, h: 512 };
    try {
      dims = await getImageDimensions(item.url);
    } catch (e) {
      console.warn('Preview dims fail', e);
    }
    nodeRuntime?.addNode?.('input-image', world.x + 50, world.y + 50, null, item.url, dims);
    closePreviewContextMenu();
  }, [closePreviewContextMenu, getImageDimensions, nodeRuntime, previewContextMenu, screenToWorld]);

  return {
    handlePreviewRightClick,
    closePreviewContextMenu,
    sendPreviewToChat,
    sendPreviewToCanvas,
  };
};
