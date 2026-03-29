import type { MutableRefObject, RefObject } from 'react';
import { useCallback, useEffect, useRef } from 'react';
import type { GraphNode } from '../domains/types/graphTypes';
import type { SelectionBoxState } from '../components/Canvas/SelectionBox';

type Updater<T> = T | ((prev: T) => T);

type UseBoxSelectionParams = {
  canvasRef: RefObject<HTMLDivElement>;
  nodesRef: MutableRefObject<GraphNode[]>;
  screenToWorld: (x: number, y: number) => { x: number; y: number };
  isSelecting: boolean;
  setIsSelecting: (value: boolean) => void;
  selectionBox: SelectionBoxState | null;
  setSelectionBox: (updater: Updater<SelectionBoxState | null>) => void;
  selectedNodeIds: Set<string>;
  setSelectedNodeIds: (updater: Updater<Set<string>>) => void;
  setSelectedNodeId: (id: string | null) => void;
};

export const useBoxSelection = ({
  canvasRef,
  nodesRef,
  screenToWorld,
  isSelecting,
  setIsSelecting,
  selectionBox,
  setSelectionBox,
  selectedNodeIds,
  setSelectedNodeIds,
  setSelectedNodeId,
}: UseBoxSelectionParams) => {
  const isSelectingRef = useRef(false);
  const selectionRafRef = useRef<number | null>(null);
  const pendingSelectionUpdateRef = useRef<{
    endX: number;
    endY: number;
    rect: DOMRect | null;
  } | null>(null);

  useEffect(() => {
    isSelectingRef.current = isSelecting;
  }, [isSelecting]);

  useEffect(() => {
    return () => {
      if (selectionRafRef.current) {
        cancelAnimationFrame(selectionRafRef.current);
      }
    };
  }, []);

  const handleSelectionStart = useCallback(
    (e: MouseEvent) => {
      setIsSelecting(true);
      isSelectingRef.current = true;
      const rect = canvasRef.current?.getBoundingClientRect();
      const startX = e.clientX - (rect?.left || 0);
      const startY = e.clientY - (rect?.top || 0);
      setSelectionBox({ startX, startY, endX: startX, endY: startY });
      setSelectedNodeIds(new Set<string>());
      setSelectedNodeId(null);
    },
    [canvasRef, setIsSelecting, setSelectionBox, setSelectedNodeId, setSelectedNodeIds],
  );

  const handleSelectionMove = useCallback(
    (e: MouseEvent) => {
      if (!(isSelecting || isSelectingRef.current)) {
        return false;
      }

      if (!isSelecting) {
        setIsSelecting(true);
      }
      const rect = canvasRef.current?.getBoundingClientRect();
      const endX = e.clientX - (rect?.left || 0);
      const endY = e.clientY - (rect?.top || 0);

      setSelectionBox((prev) => {
        if (!prev) return null;
        return { ...prev, endX, endY };
      });

      pendingSelectionUpdateRef.current = { endX, endY, rect };

      if (!selectionRafRef.current) {
        selectionRafRef.current = requestAnimationFrame(() => {
          if (!pendingSelectionUpdateRef.current) {
            selectionRafRef.current = null;
            return;
          }

          const { endX: nextEndX, endY: nextEndY, rect } = pendingSelectionUpdateRef.current;
          const currentSelectionBox = selectionBox;
          if (!currentSelectionBox) {
            selectionRafRef.current = null;
            return;
          }

          const boxStartX = Math.min(currentSelectionBox.startX, nextEndX);
          const boxStartY = Math.min(currentSelectionBox.startY, nextEndY);
          const boxEndX = Math.max(currentSelectionBox.startX, nextEndX);
          const boxEndY = Math.max(currentSelectionBox.startY, nextEndY);

          const worldStart = screenToWorld(
            boxStartX + (rect?.left || 0),
            boxStartY + (rect?.top || 0),
          );
          const worldEnd = screenToWorld(boxEndX + (rect?.left || 0), boxEndY + (rect?.top || 0));

          const currentNodes = nodesRef.current;
          const selected = new Set<string>();
          currentNodes.forEach((node) => {
            const nodeRight = node.x + node.width;
            const nodeBottom = node.y + node.height;
            if (
              node.x < worldEnd.x &&
              nodeRight > worldStart.x &&
              node.y < worldEnd.y &&
              nodeBottom > worldStart.y
            ) {
              selected.add(node.id);
            }
          });
          setSelectedNodeIds(selected);

          pendingSelectionUpdateRef.current = null;
          selectionRafRef.current = null;
        });
      }
      return true;
    },
    [
      canvasRef,
      isSelecting,
      nodesRef,
      screenToWorld,
      selectionBox,
      setIsSelecting,
      setSelectedNodeIds,
      setSelectionBox,
    ],
  );

  const handleSelectionEnd = useCallback(() => {
    if (!(isSelecting || isSelectingRef.current)) {
      return false;
    }

    setIsSelecting(false);
    isSelectingRef.current = false;
    setSelectionBox(null);
    if (selectedNodeIds.size === 1) {
      const nodeId = Array.from(selectedNodeIds)[0];
      setSelectedNodeId(nodeId);
    } else if (selectedNodeIds.size === 0) {
      setSelectedNodeId(null);
    }
    return true;
  }, [isSelecting, selectedNodeIds, setIsSelecting, setSelectedNodeId, setSelectionBox]);

  return {
    isSelectingRef,
    handleSelectionStart,
    handleSelectionMove,
    handleSelectionEnd,
  };
};
