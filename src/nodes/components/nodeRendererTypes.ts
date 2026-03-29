import type { GraphConnection, GraphNode } from '../../domains/types/graphTypes';
import type { NodeSettingsUpdate } from '../types';
import type { HistoryItem } from '../../domains/types/historyTypes';
import type { ApiConfig } from '../../stores/apiConfigStore';
import type { CharacterLibraryItem } from '../../stores/characterStore';
import type { PromptLibraryForm, PromptLibraryItem } from '../../stores/projectStore';
import type { ActiveDropdownState, ActiveShotState } from '../../stores/uiStateStore';
import type { ChatFile } from '../../stores/chatStore';

type Updater<T> = T | ((prev: T) => T);
type NodeAction = (...args: unknown[]) => void;

export type NodeRuntime = {
  addNode: NodeAction;
  setNodes: (updater: Updater<GraphNode[]>) => void;
  setConnections: (updater: Updater<GraphConnection[]>) => void;
  updateNodeSettings: (nodeId: string, updates: NodeSettingsUpdate) => void;
  startGeneration: NodeAction;
  updateShot: NodeAction;
};

export type NodeReadModel = {
  getConnectedVideoInputNode: (nodeId: string) => GraphNode | null;
  getConnectedVideoAnalyzeNode: (nodeId: string) => GraphNode | null;
  getConnectedImageForInput: (nodeId: string, inputType?: string) => string | null;
  getConnectedTextNodes: (nodeId: string) => string[];
  getOutputConnections: (nodeId: string) => GraphConnection[];
  getConnectedSourceNodeByType: (nodeId: string, types: string | string[]) => GraphNode | null;
  getPrimaryInputSourceNode: (nodeId: string, preferredInputType?: string) => GraphNode | null;
  getUpstreamNodeByType: (
    nodeId: string,
    types: string | string[],
    maxDepth?: number,
  ) => GraphNode | null;
  getNodeById: (nodeId: string) => GraphNode | null;
  getInputConnections: (nodeId: string, inputType?: string) => GraphConnection[];
};

export type NodeRendererData = {
  isVideoUrl: (url?: string) => boolean;
  connectedImages: string[];
  getApiConfigs: () => ApiConfig[];
  getApiConfigsMap: () => Map<string, ApiConfig>;
  generateFullWorkflow: NodeAction;
  setSettingsOpen: (value: boolean) => void;
  filterScenePrompt: (text: string) => string;
  filterCharacterPrompt: (text: string) => string;
  getStylePrefix: (style: string) => string;
  getHistory: () => HistoryItem[];
  getCharacterLibrary: () => CharacterLibraryItem[];
  setCharacterLibrary: (updater: Updater<CharacterLibraryItem[]>) => void;
  createCharacterEndpoint: string;
  setHistory: (updater: Updater<HistoryItem[]>) => void;
  setLightboxItem: (updater: Updater<HistoryItem | null>) => void;
  setLightboxOpen: (value: boolean) => void;
  screenToWorld: (x: number, y: number) => { x: number; y: number };
  getDefaultDurationForModel: NodeAction;
  getDefaultDurationsForModel: NodeAction;
  savedFolderHistory: string[];
  addFolderToHistory: NodeAction;
  nodeTimers: Record<string, number>;
  getStatusColor: (modelId: string) => string;
  isNanoBanana2: boolean;
  getPromptLibrary: () => PromptLibraryItem[];
  promptLibraryCollapsed: boolean;
  promptLibraryEditorOpen: boolean;
  getPromptLibraryForm: () => PromptLibraryForm;
  setPromptLibraryCollapsed: (value: Updater<boolean>) => void;
  setPromptLibraryEditorOpen: (value: Updater<boolean>) => void;
  setPromptLibraryForm: (updater: Updater<PromptLibraryForm>) => void;
};

export type NodeRendererUi = {
  activeShot: ActiveShotState;
  setActiveShot: (updater: Updater<ActiveShotState>) => void;
  setIsMouseOverStoryboard: (value: boolean) => void;
  characterReferenceBarExpanded: Record<string, boolean>;
  setCharacterReferenceBarExpanded: (updater: Updater<Record<string, boolean>>) => void;
  setCharactersOpen: (value: boolean) => void;
  setChatFiles: (updater: Updater<ChatFile[]>) => void;
  setIsChatOpen: (value: boolean) => void;
  setActiveDropdown: (value: ActiveDropdownState) => void;
  activeDropdown: ActiveDropdownState;
};

export type NodeRendererHandlers = {
  handleDrop: NodeAction;
  handleDragOver: NodeAction;
  handleDragLeave: NodeAction;
  handleInputImageRightClick: NodeAction;
  handleFileUpload: NodeAction;
  handleVideoDrop: NodeAction;
  handleVideoFileUpload: NodeAction;
  handleAutoExtractKeyframes: NodeAction;
  handleSmartExtractKeyframes: NodeAction;
  handleToggleKeyframe: NodeAction;
  openFrameContextMenu: NodeAction;
  handleAutoVideoAnalysis: NodeAction;
  handleGeneratePrompts: NodeAction;
  importShotsFromAnalysis: NodeAction;
  generateSingleShot: NodeAction;
  deleteShot: NodeAction;
  addEmptyShot: NodeAction;
  handlePreviewRightClick: NodeAction;
  getImageDimensions: (url: string) => Promise<{ w: number; h: number }>;
  addPromptLibraryItem: NodeAction;
  applyLibraryPrompt: NodeAction;
  removePromptLibraryItem: NodeAction;
};

export type NodeRendererProps = {
  nodeId: string;
  theme: string;
  view: { x: number; y: number; zoom: number };
  isPerformanceMode: boolean;
  runtime: NodeRuntime;
  readModel: NodeReadModel;
  data: NodeRendererData;
  ui: NodeRendererUi;
  handlers: NodeRendererHandlers;
};

export type NodeRenderContext = {
  node: GraphNode;
  theme: string;
  view: { x: number; y: number; zoom: number };
  isPerformanceMode: boolean;
  runtime: NodeRuntime;
  readModel: NodeReadModel;
  data: NodeRendererData;
  ui: NodeRendererUi;
  handlers: NodeRendererHandlers;
};
