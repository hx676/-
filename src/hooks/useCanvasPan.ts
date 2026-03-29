import type { MutableRefObject } from 'react';
import { useCallback, useEffect, useRef } from 'react';
import type { CanvasView } from '../stores/canvasStore';

type Updater<T> = T | ((prev: T) => T);

type UseCanvasPanParams = {
    setView: (updater: Updater<CanvasView>) => void;
    isPanning: boolean;
    setIsPanning: (value: boolean) => void;
    setIsDragging: (value: boolean) => void;
    isSelectingRef: MutableRefObject<boolean>;
};

export const useCanvasPan = ({
    setView,
    isPanning,
    setIsPanning,
    setIsDragging,
    isSelectingRef,
}: UseCanvasPanParams) => {
    const isPanningRef = useRef(false);
    const lastMousePosRef = useRef({ x: 0, y: 0 });
    const panRafRef = useRef<number | null>(null);
    const pendingPanUpdateRef = useRef<{ dx: number; dy: number } | null>(null);
    const panThrottleLastTsRef = useRef(0);

    useEffect(() => {
        isPanningRef.current = isPanning;
    }, [isPanning]);

    useEffect(() => {
        return () => {
            if (panRafRef.current) {
                cancelAnimationFrame(panRafRef.current);
            }
        };
    }, []);

    const startPan = useCallback((e: MouseEvent | PointerEvent) => {
        setIsPanning(true);
        isPanningRef.current = true;
        setIsDragging(false);
        lastMousePosRef.current = { x: e.clientX, y: e.clientY };
    }, [setIsDragging, setIsPanning]);

    const handlePanMove = useCallback((e: MouseEvent | PointerEvent) => {
        if (!(isPanning || isPanningRef.current) || (isSelectingRef && isSelectingRef.current)) {
            return false;
        }
        setIsDragging(true);
        const dx = e.clientX - lastMousePosRef.current.x;
        const dy = e.clientY - lastMousePosRef.current.y;

        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) {
            return true;
        }

        if (pendingPanUpdateRef.current) {
            pendingPanUpdateRef.current.dx += dx;
            pendingPanUpdateRef.current.dy += dy;
        } else {
            pendingPanUpdateRef.current = { dx, dy };
        }

        const nowTs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        const lastTs = panThrottleLastTsRef.current || 0;
        if (nowTs - lastTs >= 10 && pendingPanUpdateRef.current) {
            const { dx: accDx, dy: accDy } = pendingPanUpdateRef.current;
            setView((prev) => {
                const safeZoom = Math.max(0.2, Math.min(3.0, prev.zoom));
                const precision = safeZoom < 0.5 || safeZoom > 2.5 ? 1000 : 100;
                return {
                    ...prev,
                    zoom: safeZoom,
                    x: Math.round((prev.x + accDx) * precision) / precision,
                    y: Math.round((prev.y + accDy) * precision) / precision
                };
            });
            pendingPanUpdateRef.current = null;
            panThrottleLastTsRef.current = nowTs;
        }

        lastMousePosRef.current = { x: e.clientX, y: e.clientY };
        return true;
    }, [isPanning, isSelectingRef, setIsDragging, setView]);

    const flushPanUpdate = useCallback(() => {
        if (panRafRef.current) {
            cancelAnimationFrame(panRafRef.current);
            panRafRef.current = null;
        }
        if (pendingPanUpdateRef.current) {
            const { dx, dy } = pendingPanUpdateRef.current;
            setView((prev) => {
                const safeZoom = Math.max(0.2, Math.min(3.0, prev.zoom));
                const precision = safeZoom < 0.5 || safeZoom > 2.5 ? 1000 : 100;
                return {
                    ...prev,
                    zoom: safeZoom,
                    x: Math.round((prev.x + dx) * precision) / precision,
                    y: Math.round((prev.y + dy) * precision) / precision
                };
            });
            pendingPanUpdateRef.current = null;
        }
    }, [setView]);

    const resetPanTracking = useCallback(() => {
        lastMousePosRef.current = { x: 0, y: 0 };
    }, []);

    return {
        isPanningRef,
        lastMousePosRef,
        panRafRef,
        pendingPanUpdateRef,
        panThrottleLastTsRef,
        startPan,
        handlePanMove,
        flushPanUpdate,
        resetPanTracking,
    };
};
