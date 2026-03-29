import type { MutableRefObject } from 'react';
import { useCallback, useRef } from 'react';
import type { GraphNode } from '../domains/types/graphTypes';
import type { CanvasView } from '../stores/canvasStore';

type NodeUpdater = (node: GraphNode) => GraphNode;
type NodeUpdate = { nodeId: string; updater: NodeUpdater };
type MultiNodeDragState = {
    mouseX: number;
    mouseY: number;
    nodes: Map<string, { x: number; y: number }>;
};

type UseNodeDragParams = {
    nodesRef: MutableRefObject<GraphNode[]>;
    selectedNodeIdsRef: MutableRefObject<Set<string>>;
    dragNodeId: string | null;
    resizingNodeId: string | null;
    view: CanvasView;
    screenToWorld: (x: number, y: number) => { x: number; y: number };
    scheduleNodeUpdate: (nodeId: string, updater: NodeUpdater) => void;
    scheduleMultiNodeUpdate: (updates: NodeUpdate[]) => void;
};

export const useNodeDrag = ({
    nodesRef,
    selectedNodeIdsRef,
    dragNodeId,
    resizingNodeId,
    view,
    screenToWorld,
    scheduleNodeUpdate,
    scheduleMultiNodeUpdate,
}: UseNodeDragParams) => {
    const dragOffsetRef = useRef<Map<string, { x: number; y: number }>>(new Map());
    const dragStartPosRef = useRef<Map<string, { x: number; y: number }>>(new Map());
    const multiNodeDragStartPosRef = useRef<MultiNodeDragState | null>(null);
    const lastZoomRef = useRef<number | null>(null);

    const handleNodeDragStart = useCallback((nodeId: string, e: MouseEvent) => {
        if (!nodeId || !e) return;
        const currentNodes = nodesRef.current;
        const node = currentNodes.find((n) => n.id === nodeId);
        if (!node) return;
        const worldPos = screenToWorld(e.clientX, e.clientY);
        dragOffsetRef.current.set(nodeId, {
            x: worldPos.x - node.x,
            y: worldPos.y - node.y
        });
        dragStartPosRef.current.set(nodeId, { x: node.x, y: node.y });
    }, [nodesRef, screenToWorld]);

    const clearDragTracking = useCallback(() => {
        dragOffsetRef.current.clear();
        dragStartPosRef.current.clear();
        multiNodeDragStartPosRef.current = null;
        lastZoomRef.current = null;
    }, []);

    const handleDragMove = useCallback((e: MouseEvent | PointerEvent) => {
        if (resizingNodeId) {
            const worldPos = screenToWorld(e.clientX, e.clientY);
            scheduleNodeUpdate(resizingNodeId, (node) => ({
                ...node,
                width: Math.max(250, worldPos.x - node.x),
                height: Math.max(250, worldPos.y - node.y)
            }));
            return true;
        }

        if (!dragNodeId) {
            return false;
        }

        const { clientX, clientY } = e;
        const safeZoom = Math.max(0.2, Math.min(3.0, view.zoom));
        const threshold = safeZoom < 0.5 || safeZoom > 2.5 ? 0.5 : 1;

        const currentSelectedNodeIds = selectedNodeIdsRef.current;
        if (currentSelectedNodeIds && currentSelectedNodeIds.size > 1 && currentSelectedNodeIds.has(dragNodeId)) {
            const currentNodes = nodesRef.current;
            const currentZoom = Math.max(0.2, Math.min(3.0, view.zoom));
            if (!multiNodeDragStartPosRef.current ||
                (lastZoomRef.current !== null && Math.abs(lastZoomRef.current - currentZoom) > 0.01)) {
                const entries: Array<[string, { x: number; y: number }]> = [];
                currentSelectedNodeIds.forEach((nodeId) => {
                    const node = currentNodes.find(n => n.id === nodeId);
                    if (node) {
                        entries.push([nodeId, { x: node.x, y: node.y }]);
                    }
                });
                multiNodeDragStartPosRef.current = {
                    mouseX: clientX,
                    mouseY: clientY,
                    nodes: new Map(entries),
                };
            }
            lastZoomRef.current = currentZoom;

            const totalDeltaX = (clientX - multiNodeDragStartPosRef.current.mouseX) / currentZoom;
            const totalDeltaY = (clientY - multiNodeDragStartPosRef.current.mouseY) / currentZoom;

            const updates = Array.from(multiNodeDragStartPosRef.current.nodes.entries()).map(([nodeId, startPos]) => ({
                nodeId,
                updater: (node: GraphNode) => ({
                    ...node,
                    x: startPos.x + totalDeltaX,
                    y: startPos.y + totalDeltaY
                })
            }));
            scheduleMultiNodeUpdate(updates);
            return true;
        }

        multiNodeDragStartPosRef.current = null;

        const dragOffset = dragOffsetRef.current.get(dragNodeId);
        const dragStartPos = dragStartPosRef.current.get(dragNodeId);
        if (dragOffset && dragStartPos) {
            const worldPos = screenToWorld(clientX, clientY);
            const startMouseWorld = {
                x: dragStartPos.x + dragOffset.x,
                y: dragStartPos.y + dragOffset.y
            };
            const nextX = dragStartPos.x + (worldPos.x - startMouseWorld.x);
            const nextY = dragStartPos.y + (worldPos.y - startMouseWorld.y);
            const currentNode = nodesRef.current.find((n) => n.id === dragNodeId);
            if (currentNode) {
                const deltaX = nextX - currentNode.x;
                const deltaY = nextY - currentNode.y;
                if (Math.abs(deltaX) < threshold && Math.abs(deltaY) < threshold) {
                    return true;
                }
            }
            scheduleNodeUpdate(dragNodeId, (node) => ({
                ...node,
                x: nextX,
                y: nextY
            }));
            return true;
        }

        const deltaX = e.movementX / safeZoom;
        const deltaY = e.movementY / safeZoom;
        if (Math.abs(deltaX) < threshold && Math.abs(deltaY) < threshold) {
            return true;
        }
        scheduleNodeUpdate(dragNodeId, (node) => ({
            ...node,
            x: node.x + deltaX,
            y: node.y + deltaY
        }));
        return true;
    }, [dragNodeId, nodesRef, resizingNodeId, scheduleMultiNodeUpdate, scheduleNodeUpdate, screenToWorld, selectedNodeIdsRef, view.zoom]);

    return {
        handleNodeDragStart,
        handleDragMove,
        clearDragTracking,
    };
};
