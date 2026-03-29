import { useEffect } from 'react';
import type { GraphConnection, GraphNode } from '../domains/types/graphTypes';

type Updater<T> = T | ((prev: T) => T);

type UseDeleteShortcutParams = {
  deleteNode: (nodeId: string) => void;
  selectedNodeIdRef: { current: string | null };
  selectedNodeIdsRef: { current: Set<string> };
  selectedEdgeIdsRef?: { current: Set<string> };
  setSelectedNodeId: (id: string | null) => void;
  setSelectedNodeIds: (updater: Updater<Set<string>>) => void;
  setSelectedEdgeIds?: (updater: Updater<Set<string>>) => void;
  setConnections: (updater: Updater<GraphConnection[]>) => void;
};

export const useDeleteShortcut = ({
  deleteNode,
  selectedNodeIdRef,
  selectedNodeIdsRef,
  selectedEdgeIdsRef,
  setSelectedNodeId,
  setSelectedNodeIds,
  setSelectedEdgeIds,
  setConnections,
}: UseDeleteShortcutParams) => {
  useEffect(() => {
    const handleDeleteKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          (target as HTMLElement).isContentEditable)
      )
        return;

      if (e.key === 'Delete' || e.key === 'Del' || e.key === 'Backspace') {
        e.preventDefault();
        e.stopPropagation();

        const currentSelectedId = selectedNodeIdRef.current;
        const currentSelectedIds = selectedNodeIdsRef.current;
        const currentSelectedEdgeIds = selectedEdgeIdsRef?.current;

        if (currentSelectedId) {
          deleteNode(currentSelectedId);
          setSelectedNodeId(null);
        } else if (currentSelectedIds && currentSelectedIds.size > 0) {
          currentSelectedIds.forEach((id) => deleteNode(id));
          setSelectedNodeIds(new Set());
        } else if (currentSelectedEdgeIds && currentSelectedEdgeIds.size > 0) {
          setConnections((prev) => prev.filter((edge) => !currentSelectedEdgeIds.has(edge.id)));
          setSelectedEdgeIds?.(new Set());
        }
      }
    };

    window.addEventListener('keydown', handleDeleteKey);
    return () => {
      window.removeEventListener('keydown', handleDeleteKey);
    };
  }, [
    deleteNode,
    selectedEdgeIdsRef,
    selectedNodeIdRef,
    selectedNodeIdsRef,
    setConnections,
    setSelectedEdgeIds,
    setSelectedNodeId,
    setSelectedNodeIds,
  ]);
};
