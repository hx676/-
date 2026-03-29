import type { Connection, EdgeChange, NodeChange, XYPosition } from '@xyflow/react';
import { applyEdgeChanges, applyNodeChanges } from '@xyflow/react';
import type { GraphConnection, GraphNode, GraphNodeByType } from '../types/graphTypes';
import { resolveHandleId } from './connectionUtils';
import { getNodeSpec } from './nodeRegistry';
import type { NodeType } from '../types/nodeTypes';

const fallbackPosition = { x: 0, y: 0 };

export const normalizeGraphNode = (node: GraphNode): GraphNode => {
  const rawPos = node.position || fallbackPosition;
  const x =
    typeof rawPos.x === 'number'
      ? rawPos.x
      : typeof node.x === 'number'
        ? node.x
        : fallbackPosition.x;
  const y =
    typeof rawPos.y === 'number'
      ? rawPos.y
      : typeof node.y === 'number'
        ? node.y
        : fallbackPosition.y;
  const spec = getNodeSpec(node.type);
  const defaultSize = spec?.defaultSize;
  const width =
    Number.isFinite(node.width) && (node.width as number) > 0 ? node.width : defaultSize?.w;
  const height =
    Number.isFinite(node.height) && (node.height as number) > 0 ? node.height : defaultSize?.h;
  return {
    ...node,
    position: { x, y },
    x,
    y,
    data: node.data ?? {},
    ...(typeof width === 'number' ? { width } : {}),
    ...(typeof height === 'number' ? { height } : {}),
  };
};

export const normalizeGraphNodes = (nodes: GraphNode[]): GraphNode[] => {
  return nodes.map(normalizeGraphNode);
};

type GraphNodeInput<T extends NodeType = NodeType> = Omit<
  GraphNodeByType<T>,
  'position' | 'data'
> & {
  position?: XYPosition;
  data?: Record<string, unknown>;
};

export const buildGraphNode = <T extends NodeType>(node: GraphNodeInput<T>): GraphNodeByType<T> => {
  const position = node.position ?? { x: node.x ?? 0, y: node.y ?? 0 };
  return normalizeGraphNode({
    ...node,
    position,
    data: node.data ?? {},
  } as GraphNode) as GraphNodeByType<T>;
};

export const normalizeGraphConnection = (edge: GraphConnection): GraphConnection => {
  const source = edge.source ?? edge.from;
  const target = edge.target ?? edge.to;
  const inputType = resolveHandleId(edge.inputType, edge.targetHandle);
  return {
    ...edge,
    source,
    target,
    from: source,
    to: target,
    sourceHandle: edge.sourceHandle ?? 'default',
    targetHandle: edge.targetHandle ?? inputType ?? 'default',
    inputType: inputType === 'default' ? undefined : inputType,
  };
};

export const normalizeGraphConnections = (edges: GraphConnection[]): GraphConnection[] => {
  return edges.map(normalizeGraphConnection);
};

type GraphConnectionInput = Omit<GraphConnection, 'source' | 'target'> & {
  source?: string;
  target?: string;
};

export const buildGraphConnection = (edge: GraphConnectionInput): GraphConnection => {
  return normalizeGraphConnection({
    ...edge,
    source: edge.source ?? edge.from,
    target: edge.target ?? edge.to,
  });
};

export const applyGraphNodeChanges = (changes: NodeChange[], nodes: GraphNode[]): GraphNode[] => {
  return normalizeGraphNodes(applyNodeChanges(changes, nodes) as GraphNode[]);
};

export const applyGraphEdgeChanges = (
  changes: EdgeChange[],
  edges: GraphConnection[],
): GraphConnection[] => {
  return normalizeGraphConnections(applyEdgeChanges(changes, edges) as GraphConnection[]);
};

export const buildGraphConnectionFromConnection = (
  connection: Connection,
): GraphConnection | null => {
  const source = connection.source;
  const target = connection.target;
  if (!source || !target) return null;
  const inputType = resolveHandleId(undefined, connection.targetHandle);
  const sourceHandle = connection.sourceHandle ?? 'default';
  return normalizeGraphConnection({
    id: `edge-${Date.now()}`,
    source,
    target,
    from: source,
    to: target,
    sourceHandle,
    targetHandle: inputType ?? 'default',
    inputType: inputType === 'default' ? undefined : inputType,
  });
};
