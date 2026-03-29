import { useCallback } from 'react';
import type { SelectionContextMenuState } from '../stores/uiStateStore';

type UseSelectionContextMenuActionsParams = {
  selectedNodeId: string | null;
  selectedNodeIdsRef: { current: Set<string> };
  setSelectionContextMenu: (updater: SelectionContextMenuState) => void;
};

export const useSelectionContextMenuActions = ({
  setSelectionContextMenu,
}: UseSelectionContextMenuActionsParams) => {
  const handleCanvasContextMenu = useCallback(
    (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();

      setSelectionContextMenu({
        visible: true,
        x: e.clientX,
        y: e.clientY,
      });
    },
    [setSelectionContextMenu],
  );

  return { handleCanvasContextMenu };
};
