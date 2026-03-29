import type { GraphConnection, GraphNode } from '../types/graphTypes';
import { getNodeSpec } from './nodeRegistry';

export const resolveHandleId = (inputType?: string | null, targetHandle?: string | null) => {
  if (targetHandle && targetHandle.trim().length > 0) return targetHandle;
  if (inputType && inputType.trim().length > 0) return inputType;
  return 'default';
};

export const getConnectionHandleId = (connection: GraphConnection) => {
  return resolveHandleId(connection.inputType, connection.targetHandle);
};

const getHandleSpec = (node: GraphNode | null | undefined, handleId: string) => {
  if (!node) return null;
  const spec = getNodeSpec(node.type);
  return spec?.handles?.find((handle) => handle.id === handleId) ?? null;
};

export const getHandleMaxConnections = (node: GraphNode | null | undefined, handleId: string) => {
  const spec = node ? getNodeSpec(node.type) : null;
  const handleSpec = getHandleSpec(node, handleId);
  const policyMax = spec?.policy?.maxConnections?.[handleId];
  return handleSpec?.maxConnections ?? policyMax ?? null;
};

export const sortConnectionsByOrder = (connections: GraphConnection[]) => {
  return connections
    .map((conn, index) => ({
      conn,
      order: Number.isFinite(conn.orderIndex) ? (conn.orderIndex as number) : index,
    }))
    .sort((a, b) => a.order - b.order)
    .map((item) => item.conn);
};

export const normalizeConnectionOrder = (
  connections: GraphConnection[],
  targetId: string,
  handleId: string,
) => {
  const group = connections.filter(
    (conn) => conn.to === targetId && getConnectionHandleId(conn) === handleId,
  );
  if (group.length === 0) return connections;
  const orderedGroup = sortConnectionsByOrder(group).map((conn, index) => ({
    ...conn,
    orderIndex: index,
  }));
  const updated = new Map(orderedGroup.map((conn) => [conn.id, conn]));
  return connections.map((conn) => updated.get(conn.id) ?? conn);
};

export const appendConnectionWithPolicy = (
  connections: GraphConnection[],
  connection: GraphConnection,
  targetNode?: GraphNode | null,
) => {
  const handleId = getConnectionHandleId(connection);
  const maxConnections = getHandleMaxConnections(targetNode, handleId);
  let next = connections;

  if (typeof maxConnections === 'number' && maxConnections > 0) {
    const existing = connections.filter(
      (conn) => conn.to === connection.to && getConnectionHandleId(conn) === handleId,
    );
    if (existing.length >= maxConnections) {
      const ordered = sortConnectionsByOrder(existing);
      const removeCount = existing.length - maxConnections + 1;
      const removeIds = new Set(ordered.slice(0, removeCount).map((conn) => conn.id));
      next = connections.filter(
        (conn) =>
          !(
            conn.to === connection.to &&
            getConnectionHandleId(conn) === handleId &&
            removeIds.has(conn.id)
          ),
      );
    }
  }

  const withNew = [...next, connection];
  return normalizeConnectionOrder(withNew, connection.to, handleId);
};

export const removeConnectionWithOrder = (connections: GraphConnection[], connectionId: string) => {
  const removed = connections.find((conn) => conn.id === connectionId);
  if (!removed) return connections;
  const handleId = getConnectionHandleId(removed);
  const next = connections.filter((conn) => conn.id !== connectionId);
  return normalizeConnectionOrder(next, removed.to, handleId);
};

export const applyConnectionOrder = (
  connections: GraphConnection[],
  targetId: string,
  handleId: string,
  orderedIds: string[],
) => {
  const orderMap = new Map(orderedIds.map((id, index) => [id, index]));
  const updated = connections.map((conn) => {
    if (conn.to === targetId && getConnectionHandleId(conn) === handleId && orderMap.has(conn.id)) {
      return { ...conn, orderIndex: orderMap.get(conn.id) };
    }
    return conn;
  });
  return normalizeConnectionOrder(updated, targetId, handleId);
};
