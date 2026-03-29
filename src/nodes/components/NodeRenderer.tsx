import React from 'react';
import { renderNodeByType } from './nodeRendererRegistry';
import type { NodeRendererProps } from './nodeRendererTypes';

export const NodeRenderer = ({
  nodeId,
  theme,
  view,
  isPerformanceMode,
  runtime,
  readModel,
  data,
  ui,
  handlers,
}: NodeRendererProps) => {
  const node = readModel.getNodeById ? readModel.getNodeById(nodeId) : null;
  if (!node) return null;

  return renderNodeByType(node.type, {
    node,
    theme,
    view,
    isPerformanceMode,
    runtime,
    readModel,
    data,
    ui,
    handlers,
  });
};
