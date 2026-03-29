import { useEffect } from 'react';
import type { GraphConnection, GraphNode } from '../domains/types/graphTypes';
import type { Viewport } from '@xyflow/react';

type Updater<T> = T | ((prev: T) => T);

type CopiedNodes = {
  nodes: GraphNode[];
  connections: GraphConnection[];
  timestamp: number;
};

type UseCopyPasteShortcutsParams = {
  selectedNodeIdRef: { current: string | null };
  selectedNodeIdsRef: { current: Set<string> };
  nodesRef: { current: GraphNode[] };
  connectionsRef: { current: GraphConnection[] };
  canvasRef: { current: HTMLDivElement | null };
  view: Viewport;
  setNodes: (updater: Updater<GraphNode[]>) => void;
  setConnections: (updater: Updater<GraphConnection[]>) => void;
  setSelectedNodeId: (id: string | null) => void;
  setSelectedNodeIds: (updater: Updater<Set<string>>) => void;
  handleVideoFileUpload: (nodeId: string, file?: File | null) => void;
  getImageDimensions: (url: string) => Promise<{ w: number; h: number }>;
  copiedNodesRef: { current: CopiedNodes | null };
  mousePosRef?: { current: { x: number; y: number } | null };
};

export const useCopyPasteShortcuts = ({
  selectedNodeIdRef,
  selectedNodeIdsRef,
  nodesRef,
  connectionsRef,
  canvasRef,
  view,
  setNodes,
  setConnections,
  setSelectedNodeId,
  setSelectedNodeIds,
  handleVideoFileUpload,
  getImageDimensions,
  copiedNodesRef,
  mousePosRef,
}: UseCopyPasteShortcutsParams) => {
  useEffect(() => {
    const handleCopy = async (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (isTextInput) {
        const selection = window.getSelection();
        if (selection && selection.toString().trim()) {
          return;
        }
        e.preventDefault();
        return;
      }

      const currentSelectedId = selectedNodeIdRef.current;
      const currentSelectedIds = selectedNodeIdsRef.current;
      const selectedIds = currentSelectedId
        ? [currentSelectedId]
        : currentSelectedIds && currentSelectedIds.size > 0
          ? Array.from(currentSelectedIds)
          : [];

      if (selectedIds.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        const selectedNodes = nodesRef.current.filter((n) => selectedIds.includes(n.id));
        const relatedConnections = connectionsRef.current.filter(
          (c) => selectedIds.includes(c.from) || selectedIds.includes(c.to),
        );

        const internalConnections = relatedConnections.filter(
          (c) => selectedIds.includes(c.from) && selectedIds.includes(c.to),
        );

        copiedNodesRef.current = {
          nodes: selectedNodes.map((n) => ({ ...n })),
          connections: internalConnections.map((c) => ({ ...c })),
          timestamp: Date.now(),
        };

        console.log(`已复制 ${selectedNodes.length} 个节点`);
      }
    };

    const handlePaste = async (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (isTextInput) {
        return;
      }

      const currentSelectedId = selectedNodeIdRef.current;
      let targetNode = null;
      if (currentSelectedId) {
        targetNode = nodesRef.current.find((n) => n.id === currentSelectedId);
      }
      if (targetNode && (targetNode.type === 'input-image' || targetNode.type === 'video-input')) {
        const items = Array.from(e.clipboardData?.items || []);
        const imageItem = items.find((item) => item.type.startsWith('image/'));
        const videoItem = items.find((item) => item.type.startsWith('video/'));

        if (imageItem && targetNode.type === 'input-image') {
          e.preventDefault();
          const file = imageItem.getAsFile();
          if (file) {
            const reader = new FileReader();
            reader.onload = async (ev) => {
              const result = ev.target?.result;
              if (typeof result !== 'string') return;
              const content = result;
              let dimensions = { w: 0, h: 0 };
              try {
                dimensions = await getImageDimensions(content);
              } catch (err) {
                /* ignore */
              }
              setNodes((prev) =>
                prev.map((n) => (n.id === targetNode.id ? { ...n, content, dimensions } : n)),
              );
            };
            reader.readAsDataURL(file);
          }
          return;
        } else if (videoItem && targetNode.type === 'video-input') {
          e.preventDefault();
          const file = videoItem.getAsFile();
          if (file) {
            handleVideoFileUpload(targetNode.id, file);
          }
          return;
        }
      }

      if (
        copiedNodesRef.current &&
        copiedNodesRef.current.nodes &&
        copiedNodesRef.current.nodes.length > 0
      ) {
        e.preventDefault();
        e.stopPropagation();
        const copied = copiedNodesRef.current;

        const canvasElement = canvasRef.current;
        let pasteX = 0;
        let pasteY = 0;
        const mousePos = mousePosRef?.current;
        if (mousePos && Number.isFinite(mousePos.x) && Number.isFinite(mousePos.y)) {
          pasteX = mousePos.x;
          pasteY = mousePos.y;
        } else if (canvasElement) {
          const rect = canvasElement.getBoundingClientRect();
          const centerX = (rect.left + rect.width / 2 - view.x) / view.zoom;
          const centerY = (rect.top + rect.height / 2 - view.y) / view.zoom;
          pasteX = centerX;
          pasteY = centerY;
        }

        const originalNodes = copied.nodes;
        if (originalNodes.length === 0) return;

        const minX = Math.min(...originalNodes.map((n) => n.x || 0));
        const minY = Math.min(...originalNodes.map((n) => n.y || 0));
        const maxX = Math.max(...originalNodes.map((n) => (n.x || 0) + (n.width || 0)));
        const maxY = Math.max(...originalNodes.map((n) => (n.y || 0) + (n.height || 0)));
        const originalCenterX = (minX + maxX) / 2;
        const originalCenterY = (minY + maxY) / 2;

        const offsetX = pasteX - originalCenterX;
        const offsetY = pasteY - originalCenterY;

        const idMap = new Map();
        const baseTime = Date.now();
        copied.nodes.forEach((node, index) => {
          const newId = `node-${baseTime}-${index}-${Math.random().toString(36).substr(2, 9)}`;
          idMap.set(node.id, newId);
        });

        const newNodes = copied.nodes.map((node) => ({
          ...node,
          id: idMap.get(node.id),
          x: node.x + offsetX,
          y: node.y + offsetY,
        }));

        const newConnections = (copied.connections || [])
          .filter((conn) => conn && idMap.has(conn.from) && idMap.has(conn.to))
          .map((conn, index) => ({
            ...conn,
            id: `conn-${baseTime}-${index}-${Math.random().toString(36).substr(2, 9)}`,
            from: idMap.get(conn.from),
            to: idMap.get(conn.to),
          }));

        setNodes((prev) => [...prev, ...newNodes]);
        setConnections((prev) => [...prev, ...newConnections]);

        if (newNodes.length === 1) {
          setSelectedNodeId(newNodes[0].id);
          setSelectedNodeIds(new Set([newNodes[0].id]));
        } else if (newNodes.length > 1) {
          setSelectedNodeId(null);
          setSelectedNodeIds(new Set(newNodes.map((n) => n.id)));
        }

        console.log(`已粘贴 ${newNodes.length} 个节点`);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (!isTextInput && (e.ctrlKey || e.metaKey) && e.key === 'v') {
        const currentSelectedId = selectedNodeIdRef.current;
        if (currentSelectedId) {
          const targetNode = nodesRef.current.find((n) => n.id === currentSelectedId);
          if (
            targetNode &&
            (targetNode.type === 'input-image' || targetNode.type === 'video-input')
          ) {
            return;
          }
        }

        if (
          copiedNodesRef.current &&
          copiedNodesRef.current.nodes &&
          copiedNodesRef.current.nodes.length > 0
        ) {
          e.preventDefault();
          e.stopPropagation();
          const copied = copiedNodesRef.current;

          const canvasElement = canvasRef.current;
          let pasteX = 0;
          let pasteY = 0;
          const mousePos = mousePosRef?.current;
          if (mousePos && Number.isFinite(mousePos.x) && Number.isFinite(mousePos.y)) {
            pasteX = mousePos.x;
            pasteY = mousePos.y;
          } else if (canvasElement) {
            const rect = canvasElement.getBoundingClientRect();
            const centerX = (rect.left + rect.width / 2 - view.x) / view.zoom;
            const centerY = (rect.top + rect.height / 2 - view.y) / view.zoom;
            pasteX = centerX;
            pasteY = centerY;
          }

          const originalNodes = copied.nodes;
          if (originalNodes.length === 0) return;

          const minX = Math.min(...originalNodes.map((n) => n.x || 0));
          const minY = Math.min(...originalNodes.map((n) => n.y || 0));
          const maxX = Math.max(...originalNodes.map((n) => (n.x || 0) + (n.width || 0)));
          const maxY = Math.max(...originalNodes.map((n) => (n.y || 0) + (n.height || 0)));
          const originalCenterX = (minX + maxX) / 2;
          const originalCenterY = (minY + maxY) / 2;

          const offsetX = pasteX - originalCenterX;
          const offsetY = pasteY - originalCenterY;

          const idMap = new Map();
          const baseTime = Date.now();
          copied.nodes.forEach((node, index) => {
            const newId = `node-${baseTime}-${index}-${Math.random().toString(36).substr(2, 9)}`;
            idMap.set(node.id, newId);
          });

          const newNodes = copied.nodes.map((node) => ({
            ...node,
            id: idMap.get(node.id),
            x: node.x + offsetX,
            y: node.y + offsetY,
          }));

          const newConnections = (copied.connections || [])
            .filter((conn) => conn && idMap.has(conn.from) && idMap.has(conn.to))
            .map((conn, index) => ({
              ...conn,
              id: `conn-${baseTime}-${index}-${Math.random().toString(36).substr(2, 9)}`,
              from: idMap.get(conn.from),
              to: idMap.get(conn.to),
            }));

          setNodes((prev) => [...prev, ...newNodes]);
          setConnections((prev) => [...prev, ...newConnections]);

          if (newNodes.length === 1) {
            setSelectedNodeId(newNodes[0].id);
            setSelectedNodeIds(new Set([newNodes[0].id]));
          } else if (newNodes.length > 1) {
            setSelectedNodeId(null);
            setSelectedNodeIds(new Set(newNodes.map((n) => n.id)));
          }

          console.log(`已粘贴 ${newNodes.length} 个节点`);
        }
      }
    };

    window.addEventListener('copy', handleCopy);
    window.addEventListener('paste', handlePaste);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('copy', handleCopy);
      window.removeEventListener('paste', handlePaste);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    canvasRef,
    copiedNodesRef,
    connectionsRef,
    getImageDimensions,
    handleVideoFileUpload,
    nodesRef,
    selectedNodeIdRef,
    selectedNodeIdsRef,
    setConnections,
    setNodes,
    setSelectedNodeId,
    setSelectedNodeIds,
    view,
    mousePosRef,
  ]);
};
