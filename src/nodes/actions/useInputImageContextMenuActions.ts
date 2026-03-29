import { useCallback } from 'react';
import type { GraphNode } from '../domains/types/graphTypes';
import type { InputImageContextMenuState } from '../stores/uiStateStore';
import type { ChatFile } from '../stores/chatStore';

type Updater<T> = T | ((prev: T) => T);

type UseInputImageContextMenuActionsParams = {
  nodesMap: Map<string, GraphNode>;
  inputImageContextMenu: InputImageContextMenuState;
  setInputImageContextMenu: (updater: Updater<InputImageContextMenuState>) => void;
  setChatFiles: (updater: Updater<ChatFile[]>) => void;
  setIsChatOpen: (value: boolean) => void;
  isVideoUrl: (url?: string) => boolean;
};

export const useInputImageContextMenuActions = ({
  nodesMap,
  inputImageContextMenu,
  setInputImageContextMenu,
  setChatFiles,
  setIsChatOpen,
  isVideoUrl,
}: UseInputImageContextMenuActionsParams) => {
  const handleInputImageRightClick = useCallback(
    (e: MouseEvent, nodeId: string) => {
      e.preventDefault();
      e.stopPropagation();
      const node = nodesMap.get(nodeId);
      if (!node || !node.content) return;
      setInputImageContextMenu({ visible: true, x: e.clientX, y: e.clientY, nodeId });
    },
    [nodesMap, setInputImageContextMenu],
  );

  const closeInputImageContextMenu = useCallback(() => {
    setInputImageContextMenu({ visible: false, x: 0, y: 0, nodeId: null });
  }, [setInputImageContextMenu]);

  const sendInputImageToChat = useCallback(() => {
    const nodeId = inputImageContextMenu.nodeId;
    const node = nodesMap.get(nodeId);
    if (!node || !node.content) return;

    const isImage = !isVideoUrl(node.content);
    const isVideo = isVideoUrl(node.content);
    const fileExt = isImage ? 'png' : 'mp4';
    const mimeType = isImage ? 'image/png' : 'video/mp4';
    const newFile = {
      name: `InputImage-${Date.now()}.${fileExt}`,
      type: mimeType,
      content: node.content,
      isImage,
      isVideo,
      isAudio: false,
      fileExt,
    };
    setChatFiles((prev) => [...prev, newFile]);
    setIsChatOpen(true);
    closeInputImageContextMenu();
  }, [
    closeInputImageContextMenu,
    inputImageContextMenu,
    isVideoUrl,
    nodesMap,
    setChatFiles,
    setIsChatOpen,
  ]);

  return {
    handleInputImageRightClick,
    closeInputImageContextMenu,
    sendInputImageToChat,
  };
};
