import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import type { Connection, EdgeChange, NodeChange, Viewport } from '@xyflow/react';
import type { GraphConnection, GraphNode } from '../../domains/types/graphTypes';
import {
  applyGraphEdgeChanges,
  applyGraphNodeChanges,
  buildGraphConnectionFromConnection,
  normalizeGraphConnections,
  normalizeGraphNodes,
} from '../../domains/graph/graphAdapter';
import { appendConnectionWithPolicy } from '../../domains/graph/connectionUtils';

type Updater<T> = T | ((prev: T) => T);

export const useFlowGraphState = () => {
  const [nodes, setNodesState] = useState<GraphNode[]>([]);
  const [connections, setConnectionsState] = useState<GraphConnection[]>([]);
  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, zoom: 1 });

  const [selectedNodeIds, setSelectedNodeIds] = useState<Set<string>>(new Set());
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeIds, setSelectedEdgeIds] = useState<Set<string>>(new Set());

  const [isDragging, setIsDragging] = useState(false);
  const [isPanning, setIsPanning] = useState(false);

  const nodesRef = useRef<GraphNode[]>(nodes);
  const connectionsRef = useRef<GraphConnection[]>(connections);
  const selectedNodeIdRef = useRef<string | null>(selectedNodeId);
  const selectedNodeIdsRef = useRef<Set<string>>(selectedNodeIds);
  const selectedEdgeIdsRef = useRef<Set<string>>(selectedEdgeIds);
  const viewportRef = useRef<Viewport>(viewport);
  const pendingSelectionRef = useRef(false);
  const copiedNodesRef = useRef<{
    nodes: GraphNode[];
    connections: GraphConnection[];
    timestamp: number;
  } | null>(null);
  const mousePosRef = useRef<{ x: number; y: number } | null>(null);
  const panResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  useEffect(() => {
    connectionsRef.current = connections;
  }, [connections]);

  useEffect(() => {
    selectedNodeIdRef.current = selectedNodeId;
  }, [selectedNodeId]);

  useEffect(() => {
    selectedNodeIdsRef.current = selectedNodeIds;
  }, [selectedNodeIds]);

  useEffect(() => {
    selectedEdgeIdsRef.current = selectedEdgeIds;
  }, [selectedEdgeIds]);

  useEffect(() => {
    viewportRef.current = viewport;
  }, [viewport]);

  const setNodes = useCallback((updater: Updater<GraphNode[]>) => {
    setNodesState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      return normalizeGraphNodes(next);
    });
  }, []);

  const setConnections = useCallback((updater: Updater<GraphConnection[]>) => {
    setConnectionsState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      return normalizeGraphConnections(next);
    });
  }, []);

  const onNodesChange = useCallback((changes: NodeChange[]) => {
    setNodesState((prev) => {
      const next = applyGraphNodeChanges(changes, prev);
      const selected = next.filter((node) => node.selected).map((node) => node.id);
      const selectedSet = new Set(selected);
      setSelectedNodeIds(selectedSet);
      setSelectedNodeId(selected.length === 1 ? selected[0] : null);
      return next;
    });
  }, []);

  const onEdgesChange = useCallback((changes: EdgeChange[]) => {
    setConnectionsState((prev) => applyGraphEdgeChanges(changes, prev));
  }, []);

  const onConnect = useCallback(
    (connection: Connection) => {
      const edge = buildGraphConnectionFromConnection(connection);
      if (!edge) return;
      setConnectionsState((prev) => {
        const targetNode = nodesRef.current.find((node) => node.id === edge.target) || null;
        return appendConnectionWithPolicy(prev, edge, targetNode);
      });
    },
    [nodesRef],
  );

  const syncSelectionFlags = useCallback((ids: Set<string>) => {
    setNodesState((prev) =>
      prev.map((node) => ({
        ...node,
        selected: ids.has(node.id),
      })),
    );
  }, []);

  const setSelection = useCallback(
    (nextSet: Set<string>, nextActiveId: string | null) => {
      const normalized = new Set(nextSet);
      setSelectedNodeIds(normalized);
      setSelectedNodeId(nextActiveId);
      syncSelectionFlags(normalized);
      pendingSelectionRef.current = true;
    },
    [syncSelectionFlags],
  );

  const handleNodeClick = useCallback(
    (event: ReactMouseEvent, node: GraphNode) => {
      if (!node) return;
      const isMulti = event.metaKey || event.ctrlKey;
      const next = new Set(isMulti ? selectedNodeIdsRef.current : []);
      if (isMulti && next.has(node.id)) {
        next.delete(node.id);
      } else {
        next.add(node.id);
      }
      const activeId = next.size === 1 ? Array.from(next)[0] : next.has(node.id) ? node.id : null;
      setSelection(next, activeId);
    },
    [setSelection, selectedNodeIdsRef],
  );

  const handlePaneClick = useCallback(() => {
    if (selectedNodeIdsRef.current.size === 0 && !selectedNodeIdRef.current) return;
    setSelection(new Set(), null);
  }, [setSelection, selectedNodeIdsRef, selectedNodeIdRef]);

  const handleSelectionChange = useCallback(
    ({
      nodes: selectedNodes,
      edges: selectedEdges,
    }: {
      nodes: GraphNode[];
      edges?: GraphConnection[];
    }) => {
      const nodeIds = selectedNodes.map((n) => n.id);
      const edgeIds = (selectedEdges || []).map((e) => e.id);
      setSelectedEdgeIds(new Set(edgeIds));

      if (nodeIds.length === 0 && selectedNodeIdsRef.current.size > 0) {
        if (pendingSelectionRef.current) {
          pendingSelectionRef.current = false;
          return;
        }
        return;
      }
      pendingSelectionRef.current = false;

      const nextSelection = new Set(nodeIds);
      setSelectedNodeIds(new Set(nextSelection));
      setSelectedNodeId(nodeIds.length === 1 ? nodeIds[0] : null);
      syncSelectionFlags(nextSelection);
    },
    [syncSelectionFlags, selectedNodeIdsRef],
  );

  const schedulePanReset = useCallback(() => {
    if (panResetTimerRef.current) {
      clearTimeout(panResetTimerRef.current);
    }
    panResetTimerRef.current = setTimeout(() => {
      setIsPanning(false);
    }, 160);
  }, []);

  const handleMove = useCallback(
    (event: unknown, next: Viewport) => {
      setViewport(next);
      if (event) {
        schedulePanReset();
      }
    },
    [schedulePanReset],
  );

  const handleNodeDragStart = useCallback((_event?: unknown, _node?: GraphNode) => {
    setIsDragging(true);
  }, []);

  const handleNodeDragStop = useCallback((_event?: unknown, _node?: GraphNode) => {
    setIsDragging(false);
  }, []);

  const handleMoveStart = useCallback(
    (event?: unknown, _viewport?: Viewport) => {
      if (!event) return;
      setIsPanning(true);
      schedulePanReset();
    },
    [schedulePanReset],
  );

  const handleMoveEnd = useCallback((_event?: unknown, _viewport?: Viewport) => {
    if (panResetTimerRef.current) {
      clearTimeout(panResetTimerRef.current);
      panResetTimerRef.current = null;
    }
    setIsPanning(false);
  }, []);

  useEffect(() => {
    return () => {
      if (panResetTimerRef.current) {
        clearTimeout(panResetTimerRef.current);
      }
    };
  }, []);

  const deleteNode = useCallback(
    (nodeId: string) => {
      setNodes((prev) => prev.filter((n) => n.id !== nodeId));
      setConnections((prev) => prev.filter((c) => c.from !== nodeId && c.to !== nodeId));
      setSelectedNodeIds((prev) => {
        if (!prev || prev.size === 0 || !prev.has(nodeId)) return prev;
        const next = new Set(prev);
        next.delete(nodeId);
        setSelectedNodeId(next.size === 1 ? Array.from(next)[0] : null);
        return next;
      });
      if (selectedNodeIdRef.current === nodeId) {
        setSelectedNodeId(null);
      }
      setSelectedEdgeIds(new Set());
    },
    [setConnections, setNodes, setSelectedEdgeIds, setSelectedNodeIds],
  );

  const graphState = useMemo(
    () => ({
      nodes,
      connections,
      viewport,
      selectedNodeIds,
      selectedNodeId,
      selectedEdgeIds,
    }),
    [connections, nodes, selectedNodeId, selectedNodeIds, viewport],
  );

  return {
    nodes,
    setNodes,
    connections,
    setConnections,
    onNodesChange,
    onEdgesChange,
    onConnect,
    viewport,
    setViewport,
    handleMove,
    handleSelectionChange,
    handleNodeClick,
    handlePaneClick,
    isDragging,
    isPanning,
    handleNodeDragStart,
    handleNodeDragStop,
    handleMoveStart,
    handleMoveEnd,
    selectedNodeIds,
    selectedNodeId,
    selectedEdgeIds,
    setSelection,
    setSelectedNodeIds,
    setSelectedNodeId,
    setSelectedEdgeIds,
    deleteNode,
    nodesRef,
    connectionsRef,
    selectedNodeIdRef,
    selectedNodeIdsRef,
    selectedEdgeIdsRef,
    viewportRef,
    copiedNodesRef,
    mousePosRef,
    graphState,
  };
};
