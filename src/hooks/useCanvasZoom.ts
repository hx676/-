import type { RefObject } from 'react';
import { useCallback, useEffect } from 'react';
import type { CanvasView } from '../stores/canvasStore';

type Updater<T> = T | ((prev: T) => T);

type UseCanvasZoomParams = {
    canvasRef: RefObject<HTMLDivElement>;
    setView: (updater: Updater<CanvasView>) => void;
    minZoom?: number;
    maxZoom?: number;
};

export const useCanvasZoom = ({
    canvasRef,
    setView,
    minZoom = 0.2,
    maxZoom = 3,
}: UseCanvasZoomParams) => {
    const handleWheel = useCallback((e: WheelEvent) => {
        const canvasElement = canvasRef.current;
        if (!canvasElement) return;

        if (e.ctrlKey) {
            try {
                if (e.cancelable) {
                    e.preventDefault();
                    e.stopPropagation();
                }
            } catch (err) {
                // ignore passive event listener errors
            }
            return;
        }

        const target = e.target as HTMLElement | null;
        let isInsideNode = false;
        let scrollableElement = null;

        let current = target;
        while (current && current !== canvasElement) {
            if (current.classList) {
                const isStoryboardContainer = current.classList.contains('flex') &&
                    current.classList.contains('flex-col') &&
                    current.classList.contains('h-full') &&
                    current.classList.contains('rounded-xl') &&
                    current.classList.contains('overflow-hidden');

                if (current.classList.contains('video-input-container') ||
                    current.classList.contains('video-analyze-container') ||
                    isStoryboardContainer) {
                    isInsideNode = true;

                    if (isStoryboardContainer) {
                        scrollableElement = current.querySelector('.flex-1.overflow-y-auto.custom-scrollbar');
                        if (!scrollableElement) {
                            scrollableElement = current.querySelector('.flex-1.overflow-y-auto');
                        }
                    } else {
                        scrollableElement = current.querySelector('.overflow-y-auto, .custom-scrollbar, [class*="overflow-y"]');
                        if (!scrollableElement) {
                            const style = window.getComputedStyle(current);
                            if (style.overflowY === 'auto' || style.overflowY === 'scroll' ||
                                current.classList.contains('custom-scrollbar')) {
                                scrollableElement = current;
                            }
                        }
                    }
                    break;
                }

                const container = current.closest('.video-input-container, .video-analyze-container');
                if (container) {
                    isInsideNode = true;
                    scrollableElement = container.querySelector('.overflow-y-auto, .custom-scrollbar, [class*="overflow-y"]');
                    if (!scrollableElement) {
                        const style = window.getComputedStyle(container);
                        if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
                            scrollableElement = container;
                        }
                    }
                    break;
                }

                const storyboardContainer = current.closest('.flex.flex-col.h-full.rounded-xl.overflow-hidden');
                if (storyboardContainer) {
                    isInsideNode = true;
                    scrollableElement = storyboardContainer.querySelector('.flex-1.overflow-y-auto.custom-scrollbar');
                    if (!scrollableElement) {
                        scrollableElement = storyboardContainer.querySelector('.flex-1.overflow-y-auto');
                    }
                    break;
                }
            }
            current = current.parentElement;
        }

        if (isInsideNode && scrollableElement) {
            try {
                if (e.cancelable) {
                    e.preventDefault();
                    e.stopPropagation();
                }
            } catch (err) {
                // ignore passive event listener errors
            }
            const maxScroll = scrollableElement.scrollHeight - scrollableElement.clientHeight;
            const currentScroll = scrollableElement.scrollTop;
            const newScroll = Math.max(0, Math.min(maxScroll, currentScroll + e.deltaY));
            scrollableElement.scrollTop = newScroll;
            return;
        }

        try {
            if (e.cancelable) {
                e.preventDefault();
            }
        } catch (err) {
            // ignore passive event listener errors
        }
        const rect = canvasElement.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        setView((prev) => {
            const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
            let newZoom = Math.min(Math.max(prev.zoom * zoomFactor, minZoom), maxZoom);
            newZoom = Math.round(newZoom * 10000) / 10000;
            const scale = newZoom / prev.zoom;
            const newX = mouseX - (mouseX - prev.x) * scale;
            const newY = mouseY - (mouseY - prev.y) * scale;
            const precision = newZoom < 0.5 || newZoom > 2.5 ? 1000 : 100;
            return {
                zoom: newZoom,
                x: Math.round(newX * precision) / precision,
                y: Math.round(newY * precision) / precision
            };
        });
    }, [canvasRef, maxZoom, minZoom, setView]);

    useEffect(() => {
        const canvasElement = canvasRef.current;
        if (!canvasElement) return undefined;

        const wheelHandler = (e: WheelEvent) => handleWheel(e);
        canvasElement.addEventListener('wheel', wheelHandler, { passive: false });
        return () => {
            canvasElement.removeEventListener('wheel', wheelHandler);
        };
    }, [canvasRef, handleWheel]);

    return { handleWheel };
};
