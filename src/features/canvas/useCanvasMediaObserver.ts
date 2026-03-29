import { useEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import type { GraphNode } from '../../domains/types/graphTypes';

type CanvasMediaObserverParams = {
  canvasRef: RefObject<HTMLDivElement | null>;
  nodes: GraphNode[];
};

export const useCanvasMediaObserver = ({ canvasRef, nodes }: CanvasMediaObserverParams) => {
  const mediaObserverRef = useRef<IntersectionObserver | null>(null);
  const observedNodeElsRef = useRef<Set<Element>>(new Set());
  const mediaScanTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nodeStructureSignature = useMemo(
    () => nodes.map((node) => `${node.id}:${node.hidden ? 1 : 0}`).join('|'),
    [nodes],
  );

  useEffect(() => {
    const rootEl = canvasRef.current;
    if (!rootEl) return;

    if (!mediaObserverRef.current) {
      mediaObserverRef.current = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const el = entry.target;
            if (!entry.isIntersecting) {
              el.classList.add('media-offscreen');
            } else {
              el.classList.remove('media-offscreen');
            }
          });
        },
        {
          root: null,
          threshold: 0,
        },
      );
    }

    const obs = mediaObserverRef.current;

    if (mediaScanTimerRef.current) clearTimeout(mediaScanTimerRef.current);
    mediaScanTimerRef.current = setTimeout(() => {
      const nodeEls = rootEl.querySelectorAll('.node-wrapper');
      nodeEls.forEach((el) => {
        if (!observedNodeElsRef.current.has(el)) {
          obs.observe(el);
          observedNodeElsRef.current.add(el);
        }
      });
      Array.from(observedNodeElsRef.current).forEach((el) => {
        if (!rootEl.contains(el)) {
          try {
            obs.unobserve(el);
          } catch {}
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
  }, [canvasRef, nodeStructureSignature]);

  useEffect(
    () => () => {
      if (mediaScanTimerRef.current) {
        clearTimeout(mediaScanTimerRef.current);
      }
      if (mediaObserverRef.current) {
        mediaObserverRef.current.disconnect();
      }
      observedNodeElsRef.current.clear();
    },
    [],
  );
};
