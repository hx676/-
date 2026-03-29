import { useCallback } from 'react';
import type { MutableRefObject } from 'react';
import type { GraphConnection, GraphNode } from '../domains/types/graphTypes';

type AutoArrangeOptions = {
  nodesRef: MutableRefObject<GraphNode[]>;
  selectedNodeIdRef: MutableRefObject<string | null>;
  selectedNodeIdsRef: MutableRefObject<Set<string>>;
  connectionsRef: MutableRefObject<GraphConnection[]>;
  setNodes: (updater: (prev: GraphNode[]) => GraphNode[]) => void;
};

type GraphEntry = {
  id: string;
  node: GraphNode;
  parents: string[];
  children: string[];
  level: number;
  rank: number;
  barycenter?: number;
};

export const useAutoArrangeNodes = ({
  nodesRef,
  selectedNodeIdRef,
  selectedNodeIdsRef,
  connectionsRef,
  setNodes,
}: AutoArrangeOptions) => {
  const autoArrangeNodes = useCallback(() => {
    const currentSelectedId = selectedNodeIdRef.current;
    const currentSelectedIds = selectedNodeIdsRef.current;

    let nodesToArrange: GraphNode[] = [];

    if (currentSelectedId) {
      const node = nodesRef.current.find((n) => n.id === currentSelectedId);
      if (node) nodesToArrange = [node];
    } else if (currentSelectedIds && currentSelectedIds.size > 0) {
      nodesToArrange = nodesRef.current.filter((n) => currentSelectedIds.has(n.id));
    }

    if (nodesToArrange.length < 2) {
      alert('请至少选中两个节点进行智能整理');
      return;
    }

    const targetNodeIds = new Set(nodesToArrange.map((n) => n.id));

    const graph: Record<string, GraphEntry> = {};
    nodesToArrange.forEach((n) => {
      graph[n.id] = {
        id: n.id,
        node: n,
        parents: [],
        children: [],
        level: 0,
        rank: 0,
      };
    });

    connectionsRef.current.forEach((conn) => {
      if (targetNodeIds.has(conn.from) && targetNodeIds.has(conn.to)) {
        const fromEntry = graph[conn.from];
        const toEntry = graph[conn.to];
        if (fromEntry && toEntry) {
          fromEntry.children.push(conn.to);
          toEntry.parents.push(conn.from);
        }
      }
    });

    let roots = Object.values(graph).filter((n) => n.parents.length === 0);
    if (roots.length === 0 && nodesToArrange.length > 0) {
      roots = [Object.values(graph)[0]];
    }

    const calcLevels = () => {
      const queue: Array<{ node: GraphEntry; lvl: number }> = roots.map((r) => ({
        node: r,
        lvl: 0,
      }));

      while (queue.length > 0) {
        const next = queue.shift();
        if (!next) break;
        const { node, lvl } = next;
        if (lvl >= node.level) {
          node.level = lvl;
          node.children.forEach((childId) => {
            const childNode = graph[childId];
            if (childNode) {
              if (lvl < 20) {
                queue.push({ node: childNode, lvl: lvl + 1 });
              }
            }
          });
        }
      }
    };
    calcLevels();

    const maxLevel = Math.max(...Object.values(graph).map((n) => n.level));
    const layers: GraphEntry[][] = Array.from({ length: maxLevel + 1 }, () => [] as GraphEntry[]);

    Object.values(graph).forEach((n) => {
      layers[n.level].push(n);
    });

    layers.forEach((layer) => {
      layer.sort((a, b) => a.node.y - b.node.y);
    });

    const iterations = 3;

    for (let i = 0; i < iterations; i++) {
      for (let l = 1; l < layers.length; l++) {
        const layer = layers[l];
        layer.forEach((n) => {
          if (n.parents.length > 0) {
            let sumRank = 0;
            n.parents.forEach((pid) => {
              const parentNode = graph[pid];
              if (!parentNode) return;
              const parentLayerIndex = layers[l - 1].indexOf(parentNode);
              if (parentLayerIndex !== -1) sumRank += parentLayerIndex;
            });
            n.barycenter = sumRank / n.parents.length;
          } else {
            n.barycenter = layers[l].indexOf(n);
          }
        });
        layer.sort((a, b) => (a.barycenter || 0) - (b.barycenter || 0));
      }

      for (let l = layers.length - 2; l >= 0; l--) {
        const layer = layers[l];
        layer.forEach((n) => {
          if (n.children.length > 0) {
            let sumRank = 0;
            n.children.forEach((cid) => {
              const childNode = graph[cid];
              if (!childNode) return;
              const childLayerIndex = layers[l + 1].indexOf(childNode);
              if (childLayerIndex !== -1) sumRank += childLayerIndex;
            });
            n.barycenter = sumRank / n.children.length;
          } else {
            n.barycenter = layers[l].indexOf(n);
          }
        });
        layer.sort((a, b) => (a.barycenter || 0) - (b.barycenter || 0));
      }
    }

    const startX = Math.min(...nodesToArrange.map((n) => n.x));
    const startY = Math.min(...nodesToArrange.map((n) => n.y));
    const H_SPACING = 150;
    const V_SPACING = 40;

    let currentX = startX;
    const updatedNodesMap = new Map<string, GraphNode>();

    layers.forEach((layer) => {
      if (layer.length === 0) return;

      const maxW = Math.max(...layer.map((n) => n.node.width || 260));
      let currentY = startY;

      layer.forEach((graphNode) => {
        updatedNodesMap.set(graphNode.id, {
          ...graphNode.node,
          x: currentX,
          y: currentY,
        });
        currentY += (graphNode.node.height || 200) + V_SPACING;
      });

      currentX += maxW + H_SPACING;
    });

    setNodes((prev) =>
      prev.map((node) => {
        const updatedNode = updatedNodesMap.get(node.id);
        return updatedNode || node;
      }),
    );
  }, [connectionsRef, nodesRef, selectedNodeIdRef, selectedNodeIdsRef, setNodes]);

  return {
    autoArrangeNodes,
  };
};
