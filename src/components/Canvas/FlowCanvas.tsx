import React, { useEffect, useMemo, useState } from 'react';
import type {
  EdgeTypes,
  NodeMouseHandler,
  NodeTypes,
  OnConnect,
  OnEdgesChange,
  OnMove,
  OnMoveEnd,
  OnMoveStart,
  OnNodesChange,
  OnNodeDrag,
  OnSelectionChangeFunc,
  Viewport,
} from '@xyflow/react';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  MiniMap,
  Panel,
  ReactFlow,
  SelectionMode,
} from '@xyflow/react';
import type { GraphConnection, GraphNode } from '../../domains/types/graphTypes';
import { NODE_REGISTRY } from '../../nodes/registry';
import { useSettingsStore } from '../../stores/settingsStore';
import { FlowNode } from '../../nodes/extensions/core/components/FlowNode';
import { FlowNodeContextProvider } from './FlowCanvasContext';
import { DashedEdge } from './DashedEdge';

type FlowCanvasProps = {
  theme: string;
  nodes: GraphNode[];
  edges: GraphConnection[];
  viewport: Viewport;
  onNodesChange: OnNodesChange<GraphNode>;
  onEdgesChange: OnEdgesChange<GraphConnection>;
  onConnect: OnConnect;
  onMove: OnMove;
  onMoveStart: OnMoveStart;
  onMoveEnd: OnMoveEnd;
  onNodeDragStart: OnNodeDrag;
  onNodeDragStop: OnNodeDrag;
  onSelectionChange: OnSelectionChangeFunc;
  onNodeClick: NodeMouseHandler<GraphNode>;
  onPaneClick: (event: React.MouseEvent) => void;
  onPaneContextMenu: (event: React.MouseEvent) => void;
  onPaneDoubleClick: (event: React.MouseEvent) => void;
  onConnectEnd?: (event: MouseEvent | TouchEvent) => void;
  onConnectStart?: (
    event: MouseEvent | TouchEvent,
    params: { nodeId: string | null; handleId: string | null; handleType: string | null },
  ) => void;
  onPaneMouseMove: (event: React.MouseEvent) => void;
  canvasRef: React.MutableRefObject<HTMLDivElement | null>;
  nodeContext: React.ComponentProps<typeof FlowNodeContextProvider>['value'];
  children?: React.ReactNode;
};

export const FlowCanvas = ({
  theme,
  nodes,
  edges,
  viewport,
  onNodesChange,
  onEdgesChange,
  onConnect,
  onMove,
  onMoveStart,
  onMoveEnd,
  onNodeDragStart,
  onNodeDragStop,
  onSelectionChange,
  onNodeClick,
  onPaneClick,
  onPaneContextMenu,
  onPaneDoubleClick,
  onConnectEnd,
  onConnectStart,
  onPaneMouseMove,
  canvasRef,
  nodeContext,
  children,
}: FlowCanvasProps) => {
  const [isPanMode, setIsPanMode] = useState(false);
  const edgeLineStyle = useSettingsStore((state) => state.edgeLineStyle);
  const setEdgeLineStyle = useSettingsStore((state) => state.setEdgeLineStyle);

  const nodeTypes = useMemo<NodeTypes>(() => {
    return Object.keys(NODE_REGISTRY).reduce((acc, type) => {
      acc[type] = FlowNode;
      return acc;
    }, {} as NodeTypes);
  }, []);

  const edgeTypes = useMemo<EdgeTypes>(
    () => ({
      default: DashedEdge,
    }),
    [],
  );

  useEffect(() => {
    const isEditableTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      return Boolean(
        el.closest('input, textarea, select, button, [contenteditable="true"]') ||
        el.isContentEditable,
      );
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return;
      if (isEditableTarget(event.target)) return;
      event.preventDefault();
      setIsPanMode(true);
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return;
      setIsPanMode(false);
    };

    const clearPanMode = () => setIsPanMode(false);

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', clearPanMode);
    document.addEventListener('visibilitychange', clearPanMode);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', clearPanMode);
      document.removeEventListener('visibilitychange', clearPanMode);
    };
  }, []);

  return (
    <FlowNodeContextProvider value={nodeContext}>
      <div className="flex-1 relative overflow-hidden flex" data-testid="canvas-area">
        <div
          ref={canvasRef}
          id="canvas-bg"
          data-testid="canvas-root"
          className={`flex-1 h-full ${isPanMode ? 'cursor-grab' : ''}`}
          onDoubleClick={onPaneDoubleClick}
          onMouseMove={onPaneMouseMove}
          onContextMenu={onPaneContextMenu}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('application/paicanvas-media')) {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
            }
          }}
          onDrop={(e) => {
            const raw = e.dataTransfer.getData('application/paicanvas-media');
            if (!raw) return;
            e.preventDefault();
            try {
              const parsed = JSON.parse(raw) as
                | { url: string; type: string }
                | { items: Array<{ url: string; type: string }> };
              const items =
                'items' in parsed
                  ? Array.isArray(parsed.items)
                    ? parsed.items
                    : []
                  : parsed.url
                    ? [parsed]
                    : [];
              if (items.length === 0) return;
              const view = nodeContext.getView();
              const rect = canvasRef.current?.getBoundingClientRect();
              const offsetX = rect ? e.clientX - rect.left : e.clientX;
              const offsetY = rect ? e.clientY - rect.top : e.clientY;
              const worldX = (offsetX - view.x) / view.zoom;
              const worldY = (offsetY - view.y) / view.zoom;
              const gapY = 50;
              items.forEach((it, idx) => {
                if (!it?.url) return;
                const nodeType = it.type === 'video' ? 'video-input' : 'input-image';
                nodeContext.nodeRuntime.addNode(
                  nodeType,
                  worldX,
                  worldY + idx * gapY,
                  null,
                  it.url,
                );
              });
            } catch {}
          }}
        >
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onConnectEnd={onConnectEnd}
            onConnectStart={onConnectStart}
            onMove={onMove}
            onMoveStart={onMoveStart}
            onMoveEnd={onMoveEnd}
            onNodeDragStart={onNodeDragStart}
            onNodeDragStop={onNodeDragStop}
            onSelectionChange={onSelectionChange}
            onNodeClick={onNodeClick}
            onPaneClick={onPaneClick}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            defaultEdgeOptions={{ type: 'default' }}
            viewport={viewport}
            minZoom={0.2}
            maxZoom={3}
            nodesDraggable={!isPanMode}
            nodesConnectable={!isPanMode}
            elementsSelectable={!isPanMode}
            selectionOnDrag={!isPanMode}
            selectNodesOnDrag={!isPanMode}
            panOnDrag={isPanMode ? [0, 1, 2] : [1, 2]}
            panActivationKeyCode={['Space']}
            panOnScroll={false}
            selectionMode={SelectionMode.Partial}
            selectionKeyCode={['Control', 'Meta']}
            connectionMode={ConnectionMode.Strict}
            zoomOnDoubleClick={false}
            data-testid="canvas-viewport"
          >
            <Background
              gap={20}
              size={1}
              variant={BackgroundVariant.Dots}
              color={theme === 'dark' ? '#27272a' : 'rgba(0,0,0,0.08)'}
            />
            <Controls />
            <MiniMap
              nodeStrokeColor={theme === 'dark' ? '#52525b' : '#3f3f46'}
              nodeColor={theme === 'dark' ? '#52525b' : '#3f3f46'}
              nodeStrokeWidth={0}
              maskColor={theme === 'dark' ? 'rgba(9,9,11,0.6)' : 'rgba(244,244,245,0.6)'}
            />
            <Panel position="top-left" className="hidden" />
            <Panel
              position="top-right"
              className={`pointer-events-auto rounded-lg border px-2 py-2 text-[10px] shadow-sm ${
                theme === 'dark'
                  ? 'border-zinc-700 bg-zinc-900/92 text-zinc-200'
                  : 'border-zinc-300 bg-white/92 text-zinc-700'
              }`}
              style={{ marginTop: 34 }}
            >
              <div className="mb-2 text-[10px] font-semibold tracking-wide">连线样式</div>
              <div className="flex items-center gap-1">
                {[
                  { value: 'curve', label: '曲线' },
                  { value: 'polyline', label: '折线' },
                  { value: 'orthogonal', label: '直角线' },
                ].map((option) => {
                  const active = edgeLineStyle === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setEdgeLineStyle(option.value as typeof edgeLineStyle)}
                      className={`rounded-md px-2 py-1 transition-colors ${
                        active
                          ? theme === 'dark'
                            ? 'bg-blue-600 text-white'
                            : 'bg-blue-500 text-white'
                          : theme === 'dark'
                            ? 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                            : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </Panel>
            <Panel
              position="top-right"
              className={`pointer-events-none rounded-md border px-2 py-1 text-[10px] font-medium shadow-sm transition-opacity ${
                isPanMode ? 'opacity-100' : 'opacity-70'
              } ${
                theme === 'dark'
                  ? 'border-zinc-700 bg-zinc-900/90 text-zinc-200'
                  : 'border-zinc-300 bg-white/90 text-zinc-700'
              }`}
            >
              {isPanMode ? 'PAN MODE' : 'SPACE: PAN'}
            </Panel>
          </ReactFlow>
        </div>
        {children}
      </div>
    </FlowNodeContextProvider>
  );
};
