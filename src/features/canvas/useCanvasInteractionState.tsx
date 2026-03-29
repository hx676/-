import { useCallback, useEffect, useRef, useState } from 'react';
import { buildGraphConnection } from '../../domains/graph/graphAdapter';
import { useCanvasInteraction } from '../../hooks/useCanvasInteraction';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { useGraphSelection } from '../../domains/graph/selection';
import type { GraphConnection, GraphNode } from '../../domains/types/graphTypes';
import type { ActiveDropdownState } from '../../stores/uiStateStore';

type NodesUpdater = GraphNode[] | ((prev: GraphNode[]) => GraphNode[]);

type CopiedNodes = {
    nodes: GraphNode[];
    connections: GraphConnection[];
    timestamp: number;
};

type CanvasInteractionStateParams = {
    nodes: GraphNode[];
    setNodes: (updater: NodesUpdater) => void;
    connections: GraphConnection[];
    setConnections: (updater: GraphConnection[] | ((prev: GraphConnection[]) => GraphConnection[])) => void;
    view: { x: number; y: number; zoom: number };
    setView: (value: { x: number; y: number; zoom: number }) => void;
    setContextMenu: (value: unknown) => void;
    setActiveDropdown: (value: ActiveDropdownState) => void;
    setHistoryContextMenu: (value: unknown) => void;
    getImageDimensions: (url: string) => Promise<{ w: number; h: number }>;
    handleVideoFileUpload: (nodeId: string, file?: File | null) => void;
};

export const useCanvasInteractionState = ({
    nodes,
    setNodes,
    connections,
    setConnections,
    view,
    setView,
    setContextMenu,
    setActiveDropdown,
    setHistoryContextMenu,
    getImageDimensions,
    handleVideoFileUpload,
}: CanvasInteractionStateParams) => {
    const viewRef = useRef({ x: 0, y: 0, zoom: 1 });
    const viewRafRef = useRef<number | null>(null);

    const [isPanning, setIsPanning] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [dragNodeId, setDragNodeId] = useState<string | null>(null);
    const [resizingNodeId, setResizingNodeId] = useState<string | null>(null);
    const [connectingSource, setConnectingSource] = useState<string | null>(null);
    const [connectingTarget, setConnectingTarget] = useState<string | null>(null);
    const [connectingInputType, setConnectingInputType] = useState<string | null>(null);
    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
    const mousePosRef = useRef({ x: 0, y: 0 });
    const [hoverTargetId, setHoverTargetId] = useState<string | null>(null);
    const [isMouseOverStoryboard, setIsMouseOverStoryboard] = useState(false);

    const [isSelecting, setIsSelecting] = useState(false);
    const [selectionBox, setSelectionBox] = useState<null | { startX: number; startY: number; endX: number; endY: number }>(null);

    const {
        selectedIds,
        activeId: selectedNodeId,
        selectionSet: selectedNodeIds,
        setSelection,
        setSelectedIds,
        setActiveId: setSelectedNodeId,
    } = useGraphSelection();

    const setSelectedNodeIds = useCallback((updater: unknown) => {
        setSelectedIds((prevSet: unknown) => (typeof updater === 'function' ? updater(prevSet) : updater));
    }, [setSelectedIds]);

    const canvasRef = useRef<HTMLDivElement | null>(null);
    const nodesRef = useRef(nodes);
    const selectedNodeIdRef = useRef(selectedNodeId);
    const selectedNodeIdsRef = useRef(selectedNodeIds);
    const connectionsRef = useRef(connections);
    const copiedNodesRef = useRef<CopiedNodes | null>(null);

    useEffect(() => {
        viewRef.current = view;
    }, [view]);

    useEffect(() => {
        nodesRef.current = nodes;
        selectedNodeIdRef.current = selectedNodeId;
        selectedNodeIdsRef.current = selectedNodeIds;
        connectionsRef.current = connections;
    }, [nodes, selectedNodeId, selectedNodeIds, connections]);

    const {
        screenToWorld,
        handleMouseDown,
        handleMouseMove,
        handleNodeDragStart,
    } = useCanvasInteraction({
        canvasRef,
        nodesRef,
        view,
        setView,
        setNodes,
        selectedNodeIds,
        setSelectedNodeIds,
        setSelectedNodeId,
        isPanning,
        setIsPanning,
        isDragging,
        setIsDragging,
        isSelecting,
        setIsSelecting,
        selectionBox,
        setSelectionBox,
        dragNodeId,
        setDragNodeId,
        resizingNodeId,
        setResizingNodeId,
        connectingSource,
        connectingTarget,
        setContextMenu,
        setActiveDropdown,
        setHistoryContextMenu,
        setMousePos,
        selectedNodeIdsRef,
    });

    useEffect(() => {
        mousePosRef.current = mousePos;
    }, [mousePos]);

    const handleNodeMouseUp = useCallback((targetId: string, e: MouseEvent, inputType = 'default') => {
        e.stopPropagation();
        if (connectingSource && connectingSource !== targetId) {
            const exists = connections.some((c) =>
                c.from === connectingSource &&
                c.to === targetId &&
                (c.inputType || 'default') === inputType
            );
            if (!exists) {
                if (inputType !== 'default') {
                    setConnections((prev) => prev.filter((c) =>
                        !(c.to === targetId && (c.inputType || 'default') === inputType)
                    ));
                }
                setConnections((prev) => [...prev, buildGraphConnection({
                    id: `conn-${Date.now()}`,
                    from: connectingSource,
                    to: targetId,
                    inputType: inputType !== 'default' ? inputType : undefined,
                })]);
            }
        } else if (connectingTarget && connectingTarget !== targetId) {
            const actualInputType = connectingInputType || inputType;
            const exists = connections.some((c) =>
                c.from === targetId &&
                c.to === connectingTarget &&
                (c.inputType || 'default') === actualInputType
            );
            if (!exists) {
                if (actualInputType !== 'default') {
                    setConnections((prev) => prev.filter((c) =>
                        !(c.to === connectingTarget && (c.inputType || 'default') === actualInputType)
                    ));
                }
                setConnections((prev) => [...prev, buildGraphConnection({
                    id: `conn-${Date.now()}`,
                    from: targetId,
                    to: connectingTarget,
                    inputType: actualInputType !== 'default' ? actualInputType : undefined,
                })]);
            }
        }
        setConnectingSource(null);
        setConnectingTarget(null);
        setConnectingInputType(null);
        setHoverTargetId(null);
        setIsPanning(false);
        setDragNodeId(null);
        setResizingNodeId(null);
    }, [connectingSource, connectingTarget, connectingInputType, connections, setConnections]);

    const handleBackgroundClick = (e: MouseEvent) => {
        if (connectingSource) {
            const world = screenToWorld(e.clientX, e.clientY);
            setContextMenu({ visible: true, x: e.clientX, y: e.clientY, worldX: world.x, worldY: world.y, sourceNodeId: connectingSource });
            setConnectingSource(null);
        } else if (connectingTarget) {
            const world = screenToWorld(e.clientX, e.clientY);
            setContextMenu({ visible: true, x: e.clientX, y: e.clientY, worldX: world.x, worldY: world.y, targetNodeId: connectingTarget, inputType: connectingInputType });
            setConnectingTarget(null);
            setConnectingInputType(null);
        }
    };

    const handleDoubleClick = (e: MouseEvent) => {
        const target = e.currentTarget as HTMLElement;
        if (target && target.id === 'canvas-bg') {
            const world = screenToWorld(e.clientX, e.clientY);
            setContextMenu({ visible: true, x: e.clientX, y: e.clientY, worldX: world.x, worldY: world.y, sourceNodeId: undefined });
        }
    };

    const deleteNode = useCallback((id: string) => {
        setNodes((prev) => prev.filter((n) => n.id !== id));
        setConnections((prev) => prev.filter((c) => c.from !== id && c.to !== id));
        if (selectedNodeId === id) setSelectedNodeId(null);
    }, [selectedNodeId, setConnections, setNodes, setSelectedNodeId]);

    useKeyboardShortcuts({
        deleteNode,
        selectedNodeIdRef,
        selectedNodeIdsRef,
        setSelectedNodeId,
        setSelectedNodeIds,
        nodesRef,
        connectionsRef,
        canvasRef,
        view,
        setNodes,
        setConnections,
        handleVideoFileUpload,
        getImageDimensions,
        copiedNodesRef,
        mousePosRef,
    });

    return {
        viewRef,
        viewRafRef,
        isPanning,
        setIsPanning,
        isDragging,
        setIsDragging,
        dragNodeId,
        setDragNodeId,
        resizingNodeId,
        setResizingNodeId,
        connectingSource,
        setConnectingSource,
        connectingTarget,
        setConnectingTarget,
        connectingInputType,
        setConnectingInputType,
        mousePos,
        setMousePos,
        mousePosRef,
        hoverTargetId,
        setHoverTargetId,
        isMouseOverStoryboard,
        setIsMouseOverStoryboard,
        isSelecting,
        setIsSelecting,
        selectionBox,
        setSelectionBox,
        selectedNodeId,
        selectedNodeIds,
        selectedNodeIdRef,
        selectedNodeIdsRef,
        setSelection,
        setSelectedNodeIds,
        setSelectedNodeId,
        canvasRef,
        nodesRef,
        connectionsRef,
        copiedNodesRef,
        screenToWorld,
        handleMouseDown,
        handleMouseMove,
        handleNodeDragStart,
        handleNodeMouseUp,
        handleBackgroundClick,
        handleDoubleClick,
        deleteNode,
    };
};
