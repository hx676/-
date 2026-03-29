import { useCallback, useEffect } from 'react';

type UseChatResizeParams = {
  isResizingChat: boolean;
  setIsResizingChat: (value: boolean) => void;
  setChatWidth: (width: number) => void;
};

export const useChatResize = ({
  isResizingChat,
  setIsResizingChat,
  setChatWidth,
}: UseChatResizeParams) => {
  const handleChatResizeStart = useCallback(
    (e: MouseEvent) => {
      e.preventDefault();
      setIsResizingChat(true);
    },
    [setIsResizingChat],
  );

  const handleChatResizeMove = useCallback(
    (e: MouseEvent) => {
      if (!isResizingChat) return;
      const newWidth = window.innerWidth - e.clientX;
      setChatWidth(Math.max(300, Math.min(newWidth, 800)));
    },
    [isResizingChat, setChatWidth],
  );

  const handleChatResizeEnd = useCallback(() => {
    setIsResizingChat(false);
  }, [setIsResizingChat]);

  useEffect(() => {
    if (isResizingChat) {
      window.addEventListener('mousemove', handleChatResizeMove);
      window.addEventListener('mouseup', handleChatResizeEnd);
    } else {
      window.removeEventListener('mousemove', handleChatResizeMove);
      window.removeEventListener('mouseup', handleChatResizeEnd);
    }
    return () => {
      window.removeEventListener('mousemove', handleChatResizeMove);
      window.removeEventListener('mouseup', handleChatResizeEnd);
    };
  }, [isResizingChat, handleChatResizeMove, handleChatResizeEnd]);

  return {
    handleChatResizeStart,
    handleChatResizeMove,
    handleChatResizeEnd,
  };
};
