import { useEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import type { GraphNode } from '../../domains/types/graphTypes';

type CanvasViewportStateParams = {
    nodes: GraphNode[];
    canvasRef: RefObject<HTMLDivElement | null>;
    view: { x: number; y: number; zoom: number };
    viewRef: RefObject<{ x: number; y: number; zoom: number }>;
};

export const useCanvasViewportState = ({
    nodes,
    canvasRef,
    view,
    viewRef,
}: CanvasViewportStateParams) => {
    // 性能优化：计算可见节点（视口裁剪）
    const visibleNodes = useMemo(() => {
        if (!canvasRef.current) return nodes;

        const rect = canvasRef.current.getBoundingClientRect();
        const padding = 200; // 额外的渲染区域，避免边缘闪烁
        const currentView = viewRef.current;

        // 计算视口在世界坐标系中的范围
        const viewportLeft = (-currentView.x - padding) / currentView.zoom;
        const viewportRight = (rect.width - currentView.x + padding) / currentView.zoom;
        const viewportTop = (-currentView.y - padding) / currentView.zoom;
        const viewportBottom = (rect.height - currentView.y + padding) / currentView.zoom;

        // 过滤出在视口内或附近的节点
        return nodes.filter(node => {
            const nodeRight = node.x + (node.width || 0);
            const nodeBottom = node.y + (node.height || 0);

            // 检查节点是否与视口相交
            return node.x < viewportRight &&
                nodeRight > viewportLeft &&
                node.y < viewportBottom &&
                nodeBottom > viewportTop;
        });
    }, [nodes, view.x, view.y, view.zoom, canvasRef, viewRef]);

    // 媒体降载：当节点完全离开视口时，隐藏其内部 img/video（保留骨架 DOM，不影响 React 状态）
    // 注意：节点本身仍由 visibleNodes 控制渲染范围（含 padding），这里只处理“仍在 padding 内但已离开可视区”的媒体开销
    const mediaObserverRef = useRef<IntersectionObserver | null>(null);
    const observedNodeElsRef = useRef<Set<Element>>(new Set());
    const mediaScanTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        const rootEl = canvasRef.current;
        if (!rootEl) return;

        if (!mediaObserverRef.current) {
            mediaObserverRef.current = new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    const el = entry.target;
                    // 完全离开视口：隐藏媒体
                    if (!entry.isIntersecting) {
                        el.classList.add('media-offscreen');
                    } else {
                        el.classList.remove('media-offscreen');
                    }
                });
            }, {
                root: null,
                threshold: 0
            });
        }

        const obs = mediaObserverRef.current;

        // 节流扫描：避免在持续拖拽/缩放时频繁 querySelectorAll
        if (mediaScanTimerRef.current) clearTimeout(mediaScanTimerRef.current);
        mediaScanTimerRef.current = setTimeout(() => {
            const nodeEls = rootEl.querySelectorAll('.node-wrapper');
            nodeEls.forEach((el) => {
                if (!observedNodeElsRef.current.has(el)) {
                    obs.observe(el);
                    observedNodeElsRef.current.add(el);
                }
            });
            // 清理已卸载节点
            Array.from(observedNodeElsRef.current).forEach((el) => {
                if (!rootEl.contains(el)) {
                    try { obs.unobserve(el); } catch { }
                    observedNodeElsRef.current.delete(el);
                }
            });
        }, 120);

        return () => {
            if (mediaScanTimerRef.current) {
                clearTimeout(mediaScanTimerRef.current);
                mediaScanTimerRef.current = null;
            }
        };
    }, [visibleNodes, canvasRef]);

    return { visibleNodes };
};
