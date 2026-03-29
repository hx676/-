import type { Edge, Node } from '@xyflow/react';
import type { NodeSettingsMap, NodeType } from './nodeTypes';

type GraphNodeBase<T extends NodeType> = Node<Record<string, unknown>> & {
  type: T;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  collapsed?: boolean;
  expandedWidth?: number;
  expandedHeight?: number;
  content?: string;
  settings?: NodeSettingsMap[T];
  frames?: Array<{ time?: number; url?: string; type?: string }>;
  selectedKeyframes?: Array<{ time?: number; url?: string }>;
  selectedPreviewImage?: string;
  selectedPreviewImages?: string[];
  previewMjImages?: string[];
  previewType?: string;
  dimensions?: { w: number; h: number };
  videoMeta?: { duration?: number; w?: number; h?: number };
  videoFileName?: string;
  extractingFrames?: boolean;
  isGenerating?: boolean;
  isMasking?: boolean;
  maskContent?: string;
  maskingImageUrl?: string;
  maskingImageDimensions?: { w: number; h: number };
  analysisResults?: any;
  isExtractingVoiceover?: boolean;
  errorMsg?: string;
};

export type GraphNode = { [K in NodeType]: GraphNodeBase<K> }[NodeType];
export type GraphNodeByType<T extends NodeType> = Extract<GraphNode, { type: T }>;

export type GraphConnection = Edge & {
  from: string;
  to: string;
  inputType?: string;
  orderIndex?: number;
};
