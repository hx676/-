import { useCallback, useEffect, useRef } from 'react';

import type { GraphNode } from '../domains/types/graphTypes';

type Updater<T> = T | ((prev: T) => T);
type NodeUpdater = (node: GraphNode) => GraphNode;
type NodeUpdate = { nodeId: string; updater: NodeUpdater };

type UseNodeBatchUpdateParams = {
  setNodes: (updater: Updater<GraphNode[]>) => void;
};

export const useNodeBatchUpdate = ({ setNodes }: UseNodeBatchUpdateParams) => {
  const nodeUpdateRef = useRef<NodeUpdate | null>(null);
  const nodeUpdateRaf = useRef<number | null>(null);
  const multiNodeUpdateRef = useRef<NodeUpdate[] | null>(null);

  const flushNodeUpdate = useCallback(() => {
    if (multiNodeUpdateRef.current) {
      const updates = multiNodeUpdateRef.current;
      const nodeIdSet = new Set(updates.map(({ nodeId }) => nodeId));

      setNodes((prev) => {
        if (prev.length > 50 && updates.length > 10) {
          const nodeIndexMap = new Map<string, number>();
          prev.forEach((node, idx) => {
            if (nodeIdSet.has(node.id)) {
              nodeIndexMap.set(node.id, idx);
            }
          });

          const next = [...prev];
          let hasChanges = false;
          updates.forEach(({ nodeId, updater }) => {
            const idx = nodeIndexMap.get(nodeId);
            if (idx !== undefined) {
              const updatedNode = updater(next[idx]);
              if (updatedNode !== next[idx]) {
                next[idx] = updatedNode;
                hasChanges = true;
              }
            }
          });
          return hasChanges ? next : prev;
        }

        const next = [...prev];
        let hasChanges = false;
        updates.forEach(({ nodeId, updater }) => {
          const idx = next.findIndex((n) => n.id === nodeId);
          if (idx !== -1) {
            const updatedNode = updater(next[idx]);
            if (updatedNode !== next[idx]) {
              next[idx] = updatedNode;
              hasChanges = true;
            }
          }
        });
        return hasChanges ? next : prev;
      });
      multiNodeUpdateRef.current = null;
      nodeUpdateRaf.current = null;
      return;
    }

    if (!nodeUpdateRef.current) {
      nodeUpdateRaf.current = null;
      return;
    }
    const { nodeId, updater } = nodeUpdateRef.current;
    setNodes((prev) => {
      const idx = prev.findIndex((n) => n.id === nodeId);
      if (idx === -1) return prev;
      const updatedNode = updater(prev[idx]);
      if (updatedNode === prev[idx]) return prev;
      const next = [...prev];
      next[idx] = updatedNode;
      return next;
    });
    nodeUpdateRef.current = null;
    nodeUpdateRaf.current = null;
  }, [setNodes]);

  const scheduleNodeUpdate = useCallback(
    (nodeId: string, updater: NodeUpdater) => {
      nodeUpdateRef.current = { nodeId, updater };
      if (!nodeUpdateRaf.current) {
        nodeUpdateRaf.current = requestAnimationFrame(flushNodeUpdate);
      }
    },
    [flushNodeUpdate],
  );

  const scheduleMultiNodeUpdate = useCallback(
    (updates: NodeUpdate[]) => {
      if (multiNodeUpdateRef.current && nodeUpdateRaf.current) {
        const existingUpdates = multiNodeUpdateRef.current;
        const updateMap = new Map<string, NodeUpdater>();

        existingUpdates.forEach(({ nodeId, updater }) => {
          updateMap.set(nodeId, updater);
        });
        updates.forEach(({ nodeId, updater }) => {
          updateMap.set(nodeId, updater);
        });

        multiNodeUpdateRef.current = Array.from(updateMap.entries()).map(([nodeId, updater]) => ({
          nodeId,
          updater,
        }));
      } else {
        multiNodeUpdateRef.current = updates;
      }

      if (!nodeUpdateRaf.current) {
        nodeUpdateRaf.current = requestAnimationFrame(flushNodeUpdate);
      }
    },
    [flushNodeUpdate],
  );

  const flushPendingNodeUpdates = useCallback(() => {
    if (multiNodeUpdateRef.current && nodeUpdateRaf.current) {
      cancelAnimationFrame(nodeUpdateRaf.current);
      flushNodeUpdate();
    }
  }, [flushNodeUpdate]);

  useEffect(() => {
    return () => {
      if (nodeUpdateRaf.current) {
        cancelAnimationFrame(nodeUpdateRaf.current);
      }
    };
  }, []);

  return {
    scheduleNodeUpdate,
    scheduleMultiNodeUpdate,
    flushNodeUpdate,
    flushPendingNodeUpdates,
  };
};
