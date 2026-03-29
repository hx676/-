import React, { createContext, useContext } from 'react';

export type FlowNodeContextValue = {
  getTheme: () => string;
  getView: () => { x: number; y: number; zoom: number };
  getIsPerformanceMode: () => boolean;
  nodeRuntime: any;
  nodeReadModel: any;
  getNodeData: () => any;
  getNodeUi: () => any;
  getNodeHandlers: () => any;
  getSelectedNodeId: () => string | null;
  getSelectedNodeIds: () => Set<string>;
  getAdjacentNodes: (nodeId: string) => Set<string>;
};

const FlowNodeContext = createContext<FlowNodeContextValue | null>(null);

export const FlowNodeContextProvider = FlowNodeContext.Provider;

export const useFlowNodeContext = () => {
  const ctx = useContext(FlowNodeContext);
  if (!ctx) {
    throw new Error('useFlowNodeContext must be used within FlowNodeContextProvider');
  }
  return ctx;
};
