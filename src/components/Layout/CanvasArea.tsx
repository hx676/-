import type { MouseEvent, ReactNode, RefObject } from 'react';
import type {
  NodeMouseHandler,
  OnConnect,
  OnEdgesChange,
  OnMove,
  OnMoveEnd,
  OnMoveStart,
  OnNodeDrag,
  OnNodesChange,
  OnSelectionChangeFunc,
  Viewport,
} from '@xyflow/react';
import type { GraphConnection, GraphNode } from '../../domains/types/graphTypes';
import { FlowCanvas } from '../Canvas/FlowCanvas';
import type { FlowNodeContextValue } from '../Canvas/FlowCanvasContext';

type CanvasAreaProps = {
  theme: string;
  canvasRef: RefObject<HTMLDivElement>;
  view: Viewport;
  nodes: GraphNode[];
  edges: GraphConnection[];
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
  onPaneClick: (event: MouseEvent) => void;
  onPaneContextMenu: (event: MouseEvent) => void;
  onPaneDoubleClick: (event: MouseEvent) => void;
  onConnectEnd?: (event: globalThis.MouseEvent | TouchEvent) => void;
  onConnectStart?: (event: globalThis.MouseEvent | TouchEvent, params: { nodeId: string | null; handleId: string | null; handleType: string | null }) => void;
  onPaneMouseMove: (event: MouseEvent) => void;
  nodeContext: FlowNodeContextValue;
  children?: ReactNode;
};

export function CanvasArea({
  theme,
  canvasRef,
  view,
  nodes,
  edges,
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
  nodeContext,
  children,
}: CanvasAreaProps) {
  return (
    <FlowCanvas
      theme={theme}
      nodes={nodes}
      edges={edges}
      viewport={view}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onConnect={onConnect}
      onMove={onMove}
      onMoveStart={onMoveStart}
      onMoveEnd={onMoveEnd}
      onNodeDragStart={onNodeDragStart}
      onNodeDragStop={onNodeDragStop}
      onSelectionChange={onSelectionChange}
      onNodeClick={onNodeClick}
      onPaneClick={onPaneClick}
      onPaneContextMenu={onPaneContextMenu}
      onPaneDoubleClick={onPaneDoubleClick}
      onConnectEnd={onConnectEnd}
      onConnectStart={onConnectStart}
      onPaneMouseMove={onPaneMouseMove}
      canvasRef={canvasRef}
      nodeContext={nodeContext}
    >
      {children}
    </FlowCanvas>
  );
}
