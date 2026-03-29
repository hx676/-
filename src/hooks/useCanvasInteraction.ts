import type { MutableRefObject, RefObject } from 'react';
import { useCallback, useEffect } from 'react';
import { useBoxSelection } from './useBoxSelection';
import { useCanvasPan } from './useCanvasPan';
import { useCanvasZoom } from './useCanvasZoom';
import { useNodeBatchUpdate } from './useNodeBatchUpdate';
import { useNodeDrag } from './useNodeDrag';
import type { CanvasView } from '../stores/canvasStore';
import type { GraphNode } from '../domains/types/graphTypes';
import type { ActiveDropdownState, ContextMenuState, HistoryContextMenuState } from '../stores/uiStateStore';
import type { SelectionBoxState } from '../components/Canvas/SelectionBox';

type Updater<T> = T | ((prev: T) => T);

type UseCanvasInteractionParams = {
    canvasRef: RefObject<HTMLDivElement>;
    nodesRef: MutableRefObject<GraphNode[]>;
    view: CanvasView;
    setView: (updater: Updater<CanvasView>) => void;
    setNodes: (updater: Updater<GraphNode[]>) => void;
    selectedNodeIds: Set<string>;
    setSelectedNodeIds: (updater: Updater<Set<string>>) => void;
    setSelectedNodeId: (id: string | null) => void;
    isPanning: boolean;
    setIsPanning: (value: boolean) => void;
    isDragging: boolean;
    setIsDragging: (value: boolean) => void;
    isSelecting: boolean;
    setIsSelecting: (value: boolean) => void;
    selectionBox: SelectionBoxState | null;
    setSelectionBox: (updater: Updater<SelectionBoxState | null>) => void;
    dragNodeId: string | null;
    setDragNodeId: (id: string | null) => void;
    resizingNodeId: string | null;
    setResizingNodeId: (id: string | null) => void;
    connectingSource: string | null;
    connectingTarget: string | null;
    setContextMenu: (updater: Updater<ContextMenuState>) => void;
    setActiveDropdown: (value: ActiveDropdownState) => void;
    setHistoryContextMenu: (updater: Updater<HistoryContextMenuState>) => void;
    setMousePos: (pos: { x: number; y: number }) => void;
    selectedNodeIdsRef: MutableRefObject<Set<string>>;
};

export const useCanvasInteraction = ({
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
}: UseCanvasInteractionParams) => {
    const screenToWorld = useCallback((sx: number, sy: number) => {
        const rect = canvasRef.current?.getBoundingClientRect();
        const localX = rect ? sx - rect.left : sx;
        const localY = rect ? sy - rect.top : sy;
        return { x: (localX - view.x) / view.zoom, y: (localY - view.y) / view.zoom };
    }, [canvasRef, view]);

    const { scheduleNodeUpdate, scheduleMultiNodeUpdate, flushPendingNodeUpdates } = useNodeBatchUpdate({ setNodes });
    const { handleWheel } = useCanvasZoom({ canvasRef, setView, minZoom: 0.2, maxZoom: 3 });

    const {
        isSelectingRef,
        handleSelectionStart,
        handleSelectionMove,
        handleSelectionEnd,
    } = useBoxSelection({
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
    });

    const {
        isPanningRef,
        startPan,
        handlePanMove,
        flushPanUpdate,
        resetPanTracking,
    } = useCanvasPan({
        setView,
        isPanning,
        setIsPanning,
        setIsDragging,
        isSelectingRef,
    });

    const {
        handleNodeDragStart,
        handleDragMove,
        clearDragTracking,
    } = useNodeDrag({
        nodesRef,
        selectedNodeIdsRef,
        dragNodeId,
        resizingNodeId,
        view,
        screenToWorld,
        scheduleNodeUpdate,
        scheduleMultiNodeUpdate,
    });

    const handleMouseDown = useCallback((e: MouseEvent) => {
        if (e.button === 0 || e.button === 1) {
            const currentTarget = e.currentTarget as HTMLElement | null;
            if (currentTarget?.id === 'canvas-bg') {
                const selection = window.getSelection();
                if (selection && selection.toString().length > 0) {
                    return;
                }

                const target = e.target as HTMLElement | null;
                if (target && (
                    target.tagName === 'INPUT' ||
                    target.tagName === 'TEXTAREA' ||
                    target.tagName === 'SELECT' ||
                    target.tagName === 'BUTTON' ||
                    target.isContentEditable ||
                    target.closest('input, textarea, select, button, [contenteditable="true"]')
                )) {
                    return;
                }

                if (e.button === 0 && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    handleSelectionStart(e);
                    setIsPanning(false);
                    isPanningRef.current = false;
                    return;
                }

                if (!isSelectingRef.current) {
                    startPan(e);
                }
            }
        }
    }, [handleSelectionStart, isPanningRef, isSelectingRef, setIsPanning, startPan]);

    const handleMouseMove = useCallback((e: MouseEvent | PointerEvent) => {
        const { clientX, clientY } = e;
        const worldPos = screenToWorld(clientX, clientY);
        setMousePos(worldPos);

        if (handleSelectionMove(e)) {
            return;
        }

        if (handlePanMove(e)) {
            return;
        }

        handleDragMove(e);
    }, [handleDragMove, handlePanMove, handleSelectionMove, screenToWorld, setMousePos]);

    const handleMouseUp = useCallback(() => {
        flushPanUpdate();
        flushPendingNodeUpdates();

        if (handleSelectionEnd()) {
            setIsDragging(false);
            setIsPanning(false);
            isPanningRef.current = false;
            clearDragTracking();
            return;
        }

        if (isPanning || isPanningRef.current) {
            setIsPanning(false);
            isPanningRef.current = false;
            setIsDragging(false);
            if (!connectingSource && !connectingTarget && !dragNodeId && !resizingNodeId) {
                setSelectedNodeId(null);
                setSelectedNodeIds(new Set());
                setContextMenu(prev => ({ ...prev, visible: false }));
                setActiveDropdown(null);
                setHistoryContextMenu(prev => ({ ...prev, visible: false }));
            }
        }
        if (!connectingSource && !connectingTarget) {
            setDragNodeId(null);
            setResizingNodeId(null);
            clearDragTracking();
        }

        setIsDragging(false);
        isSelectingRef.current = false;
        resetPanTracking();
    }, [
        clearDragTracking,
        connectingSource,
        connectingTarget,
        dragNodeId,
        flushPanUpdate,
        flushPendingNodeUpdates,
        handleSelectionEnd,
        isPanning,
        isPanningRef,
        isSelectingRef,
        resetPanTracking,
        resizingNodeId,
        setActiveDropdown,
        setContextMenu,
        setDragNodeId,
        setHistoryContextMenu,
        setIsDragging,
        setIsPanning,
        setResizingNodeId,
        setSelectedNodeId,
        setSelectedNodeIds,
    ]);

    useEffect(() => {
        const isInteracting = isPanning || isPanningRef.current || isDragging || dragNodeId || resizingNodeId ||
            isSelecting || isSelectingRef.current || connectingSource || connectingTarget;

        if (!isInteracting) return undefined;

        const handleGlobalPointerMove = (e: PointerEvent) => {
            handleMouseMove(e);
        };

        const handleGlobalMouseMove = (e: MouseEvent) => {
            handleMouseMove(e);
        };

        const handleGlobalPointerUp = () => {
            handleMouseUp();
        };

        const handleGlobalMouseUp = () => {
            handleMouseUp();
        };

        window.addEventListener('pointermove', handleGlobalPointerMove, { passive: false });
        window.addEventListener('pointerup', handleGlobalPointerUp, { passive: false });
        window.addEventListener('mousemove', handleGlobalMouseMove, { passive: false });
        window.addEventListener('mouseup', handleGlobalMouseUp, { passive: false });

        return () => {
            window.removeEventListener('pointermove', handleGlobalPointerMove);
            window.removeEventListener('pointerup', handleGlobalPointerUp);
            window.removeEventListener('mousemove', handleGlobalMouseMove);
            window.removeEventListener('mouseup', handleGlobalMouseUp);
        };
    }, [
        connectingSource,
        connectingTarget,
        dragNodeId,
        handleMouseMove,
        handleMouseUp,
        isDragging,
        isPanning,
        isPanningRef,
        isSelecting,
        isSelectingRef,
        resizingNodeId,
    ]);

    return {
        handleWheel,
        handleMouseDown,
        handleMouseMove,
        handleMouseUp,
        screenToWorld,
        handleNodeDragStart,
    };
};
