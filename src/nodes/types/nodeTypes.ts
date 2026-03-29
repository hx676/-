export const NODE_TYPES = [
  'input-image',
  'video-input',
  'text-node',
  'grsai-chat',
  'codeproxy-chat',
  'script-beat',
  'element-extract',
  'intelligent-episode',
  'episode-splitter',
  'asset-splitter',
  'asset-batch-generate',
  'nine-grid-splitter',
  'nine-grid-reference-map',
  'nine-grid-generate',
  'nine-grid-board',
  'novel-input',
  'extract-characters-scenes',
  'character-description',
  'scene-description',
  'create-character',
  'create-scene',
  'generate-character-image',
  'generate-scene-image',
  'generate-character-video',
  'generate-scene-video',
  'video-analyze',
  'storyboard-node',
  'grsai-image',
  'gen-image',
  'gen-video',
  'image-compare',
  'preview',
  'local-save',
  'camera-node',
] as const;

export type NodeType = (typeof NODE_TYPES)[number];

import type { StoryboardShot } from './storyboardTypes';

export type NodeSettingsBase = {};

export type InputImageSettings = NodeSettingsBase & {
  imageUrl?: string;
  imageUrls?: string[];
  selectedImageIndex?: number | null;
};

export type VideoInputSettings = NodeSettingsBase;

export type TextNodeSettings = NodeSettingsBase & {
  text?: string;
  importedFileName?: string;
  importError?: string | null;
  lastImportedAt?: number | string | null;
};

export type GrsaiChatSettings = NodeSettingsBase & {
  model?: string;
  baseUrl?: string;
  stream?: boolean;
  systemPrompt?: string;
  inputText?: string;
  outputText?: string;
  isProcessing?: boolean;
  error?: string | null;
  lastProcessed?: number | string | null;
};

export type CodeProxyChatSettings = NodeSettingsBase & {
  model?: string;
  baseUrl?: string;
  systemPrompt?: string;
  inputText?: string;
  outputText?: string;
  isProcessing?: boolean;
  error?: string | null;
  lastProcessed?: number | string | null;
};

export type ScriptBeatSettings = NodeSettingsBase & {
  model?: string;
  inputText?: string;
  promptTemplate?: string;
  outputText?: string;
  thinkingText?: string;
  thinkingHidden?: boolean;
  isProcessing?: boolean;
  error?: string | null;
  lastProcessed?: number | string | null;
};

export type IntelligentEpisodeSettings = NodeSettingsBase & {
  model?: string;
  inputText?: string;
  promptTemplate?: string;
  outputText?: string;
  thinkingText?: string;
  thinkingHidden?: boolean;
  isProcessing?: boolean;
  error?: string | null;
  lastProcessed?: number | string | null;
};

export type ElementExtractSettings = NodeSettingsBase & {
  model?: string;
  inputText?: string;
  promptTemplate?: string;
  outputText?: string;
  thinkingText?: string;
  thinkingHidden?: boolean;
  isProcessing?: boolean;
  error?: string | null;
  lastProcessed?: number | string | null;
};

export type EpisodeSplitBeat = {
  beatNumber: number;
  title: string;
  content: string;
  text: string;
};

export type EpisodeSplitEpisode = {
  episodeNumber: number;
  title: string;
  summary: string;
  beats: EpisodeSplitBeat[];
  text: string;
};

export type EpisodeSplitterSettings = NodeSettingsBase & {
  inputText?: string;
  outputText?: string;
  selectedEpisodeIndex?: number;
  selectedBeatIndex?: number;
  totalEpisodes?: number;
  lastParsed?: number | string | null;
};

export type AssetSplitterCategory = 'characters' | 'scenes' | 'props';

export type AssetSplitterStyle = {
  artStyle?: string;
  colorPalette?: string;
  timeSetting?: string;
};

export type AssetSplitterItem = {
  category: AssetSplitterCategory;
  name: string;
  aliases: string[];
  description: string;
  prompt: string;
  text: string;
};

export type AssetSplitterSettings = NodeSettingsBase & {
  inputText?: string;
  outputText?: string;
  selectedCategory?: AssetSplitterCategory;
  selectedItemIndex?: number;
  totalItems?: number;
  lastParsed?: number | string | null;
};

export type AssetBatchGenerateItem = {
  name: string;
  prompt: string;
  taskId?: string;
  requestedAt?: number;
  status?: string;
  imageUrl?: string;
  error?: string | null;
};

export type AssetBatchGenerateSettings = NodeSettingsBase & {
  inputText?: string;
  selectedCategory?: AssetSplitterCategory;
  generatedCategory?: AssetSplitterCategory;
  model?: string;
  ratio?: string;
  resolution?: string;
  items?: AssetBatchGenerateItem[];
  categoryItems?: Partial<Record<AssetSplitterCategory, AssetBatchGenerateItem[]>>;
  imageUrls?: string[];
  categoryImageUrls?: Partial<Record<AssetSplitterCategory, string[]>>;
  selectedImageIndex?: number | null;
  progress?: number;
  categoryProgress?: Partial<Record<AssetSplitterCategory, number>>;
  isGenerating?: boolean;
  categoryGenerating?: Partial<Record<AssetSplitterCategory, boolean>>;
  error?: string | null;
  lastGenerated?: number | string | null;
};

export type NineGridBeat = {
  slotNumber: number;
  title: string;
  content: string;
  text: string;
};

export type NineGridPlan = {
  gridIndex: number;
  episodeId: string;
  title: string;
  description: string;
  scenes: string[];
  beats: NineGridBeat[];
  text: string;
};

export type NineGridSplitterSettings = NodeSettingsBase & {
  inputText?: string;
  outputText?: string;
  selectedGridIndex?: number;
  selectedBeatIndex?: number;
  totalGrids?: number;
  lastParsed?: number | string | null;
};

export type NineGridGenerateSettings = NodeSettingsBase & {
  model?: string;
  inputText?: string;
  globalPrompt?: string;
  ratio?: string;
  resolution?: string;
  taskIds?: string[];
  beatStartedAt?: number[];
  beatStatuses?: string[];
  beatErrors?: string[];
  imageUrls?: string[];
  selectedImageIndex?: number | null;
  selectedGridIndex?: number;
  totalBeats?: number;
  progress?: number;
  isGenerating?: boolean;
  error?: string | null;
  lastGenerated?: number | string | null;
};

export type NineGridReferenceAsset = {
  key: string;
  category: AssetSplitterCategory;
  name: string;
  aliases: string[];
  prompt: string;
  imageUrl?: string;
  sourceNodeId?: string;
};

export type NineGridReferenceBeatSelection = {
  slotNumber: number;
  characters: string[];
  scenes: string[];
  props: string[];
};

export type NineGridReferenceMapSettings = NodeSettingsBase & {
  inputText?: string;
  outputText?: string;
  selectedBeatIndex?: number;
  mappings?: NineGridReferenceBeatSelection[];
  beatContentOverrides?: Record<number, string>;
  totalBeats?: number;
  sourceSignature?: string;
  lastMapped?: number | string | null;
};

export type NineGridBoardSettings = NodeSettingsBase & {
  imageUrl?: string;
  imageUrls?: string[];
  title?: string;
  tileSize?: number;
  gap?: number;
  isComposing?: boolean;
  error?: string | null;
  lastComposed?: number | string | null;
};

export type NovelInputSettings = NodeSettingsBase & {
  content?: string;
};

export type ExtractCharactersScenesSettings = NodeSettingsBase & {
  model?: string;
  content?: string;
  promptTemplate?: string;
  analysisResults?: {
    characters?: Array<Record<string, unknown>>;
    scenes?: Array<Record<string, unknown>>;
  };
  isAnalyzing?: boolean;
  progress?: number;
  lastAnalyzed?: number | string;
  error?: string;
};

export type DescriptionSettings = NodeSettingsBase & {
  mode?: 'video' | 'image' | string;
  characterName?: string;
  characterId?: string;
  age?: string | number;
  gender?: string;
  role?: string;
  description?: string;
  sceneId?: string;
  sceneName?: string;
  prompt?: string;
  filteredPrompt?: string;
  chatModel?: string;
  isEnhancing?: boolean;
  isFiltering?: boolean;
  duration?: string;
  style?: string;
  imageModel?: string;
  imageRatio?: string;
  imageResolution?: string;
  referenceImages?: string[];
};

export type CreateEntitySettings = NodeSettingsBase & {
  name?: string;
  timeRange?: string | number | null;
  startSecond?: number;
  endSecond?: number;
  isCreating?: boolean;
  createProgress?: number;
  createError?: string | null;
  characterId?: string;
  characterUsername?: string;
};

export type GenerateImageSettings = NodeSettingsBase & {
  chatModel?: string;
  model?: string;
  ratio?: string;
  resolution?: string;
  prompt?: string;
  referenceImages?: string[];
  imageUrls?: string[];
  imageUrl?: string;
  selectedImageIndex?: number | null;
  isGenerating?: boolean;
  progress?: number;
  error?: string;
  sourceType?: NodeType;
  sourceId?: string;
};

export type GenerateVideoSettings = NodeSettingsBase & {
  model?: string;
  duration?: string;
  ratio?: string;
  resolution?: string;
  videoPrompt?: string;
  referenceImages?: string[];
  videoUrl?: string;
  isGenerating?: boolean;
  progress?: number;
  error?: string;
  isHD?: boolean;
  sourceType?: NodeType;
  sourceId?: string;
};

export type VideoAnalyzeSettings = NodeSettingsBase & {
  analysisMode?: string;
  analysisResults?: unknown[];
  voiceoverResults?: unknown[];
  segmentDuration?: number;
  model?: string;
};

export type StoryboardSettings = NodeSettingsBase & {
  shots?: StoryboardShot[];
  projectTitle?: string;
};

export type GrsaiImageSettings = NodeSettingsBase & {
  model?: string;
  prompt?: string;
  ratio?: string;
  imageSize?: string;
  baseUrl?: string;
  apiKey?: string;
  useProviderConfig?: boolean;
  requestId?: string;
  imageUrls?: string[];
  imageUrl?: string;
  selectedImageIndex?: number | null;
  isGenerating?: boolean;
  progress?: number;
  error?: string | null;
  status?: string;
  lastGenerated?: number | string | null;
};

export type GenImageSettings = GenerateImageSettings & {
  mjOw?: number | '';
  mjModel?: string;
  mjVersion?: string;
  imageCount?: number;
};

export type GenVideoSettings = GenerateVideoSettings & {
  veoFramesMode?: boolean;
  videoCount?: number;
};

export type ImageCompareSettings = NodeSettingsBase;

export type PreviewSettings = NodeSettingsBase;

export type LocalSaveSettings = NodeSettingsBase & {
  serverStatus?: 'connected' | 'error' | 'checking' | string;
  serverUrl?: string;
  subfolder?: string;
  autoSave?: boolean;
  savePath?: string;
  lastSaved?: number | string;
  lastSavedUrls?: string[];
  savedFiles?: unknown[];
};

export type CameraSettings = NodeSettingsBase & {
  camera?: string;
  lens?: string;
  focalLength?: string;
  aperture?: string;
  outputPrompt?: string;
};

export type NodeSettingsMap = {
  'input-image': InputImageSettings;
  'video-input': VideoInputSettings;
  'text-node': TextNodeSettings;
  'grsai-chat': GrsaiChatSettings;
  'codeproxy-chat': CodeProxyChatSettings;
  'script-beat': ScriptBeatSettings;
  'element-extract': ElementExtractSettings;
  'intelligent-episode': IntelligentEpisodeSettings;
  'episode-splitter': EpisodeSplitterSettings;
  'asset-splitter': AssetSplitterSettings;
  'asset-batch-generate': AssetBatchGenerateSettings;
  'nine-grid-splitter': NineGridSplitterSettings;
  'nine-grid-reference-map': NineGridReferenceMapSettings;
  'nine-grid-generate': NineGridGenerateSettings;
  'nine-grid-board': NineGridBoardSettings;
  'novel-input': NovelInputSettings;
  'extract-characters-scenes': ExtractCharactersScenesSettings;
  'character-description': DescriptionSettings;
  'scene-description': DescriptionSettings;
  'create-character': CreateEntitySettings;
  'create-scene': CreateEntitySettings;
  'generate-character-image': GenerateImageSettings;
  'generate-scene-image': GenerateImageSettings;
  'generate-character-video': GenerateVideoSettings;
  'generate-scene-video': GenerateVideoSettings;
  'video-analyze': VideoAnalyzeSettings;
  'storyboard-node': StoryboardSettings;
  'grsai-image': GrsaiImageSettings;
  'gen-image': GenImageSettings;
  'gen-video': GenVideoSettings;
  'image-compare': ImageCompareSettings;
  preview: PreviewSettings;
  'local-save': LocalSaveSettings;
  'camera-node': CameraSettings;
};

export type NodeData = NodeSettingsMap[NodeType];
export type NodeSettings = NodeSettingsMap[NodeType];
export type NodeSettingsUpdate = Partial<NodeSettings>;
