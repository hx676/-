import type { GraphNode } from '../domains/types/graphTypes';
import type { HistoryItem } from '../domains/types/historyTypes';
import type { NodeSettingsUpdate } from '../nodes/types';
import type { SplitImageInfo } from '../services/generation/providers/midjourney';
import { useAutoSave } from './useAutoSave';

type Updater<T> = T | ((prev: T) => T);

type UseProjectAutoSaveParams = {
  nodes: GraphNode[];
  getConnectedInputImages: (nodeId: string, inputType?: string) => string[];
  updateNodeSettings: (nodeId: string, updates: NodeSettingsUpdate) => void;
  isVideoUrl: (url?: string) => boolean;
  history: HistoryItem[];
  setHistory: (updater: Updater<HistoryItem[]>) => void;
  splitMidjourneyImage: (url: string, ratio?: string) => Promise<SplitImageInfo[]>;
};

export const useProjectAutoSave = (params: UseProjectAutoSaveParams) => {
  useAutoSave(params);
};
