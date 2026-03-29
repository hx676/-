import type { ApiConfig } from '../../stores/apiConfigStore';
import { DEFAULT_EXTRACT_ASSETS_TEMPLATE } from '../../domains/prompts/extractAssetsPrompt';
import { DEFAULT_SCRIPT_BEAT_TEMPLATE } from '../../domains/prompts/scriptBeatPrompt';
import type { NodeData, NodeType } from '../types/nodeTypes';

export type NodeHandleKind = 'source' | 'target';
export type NodeHandlePosition = 'left' | 'right' | 'top' | 'bottom';

export type NodeHandleSpec = {
  id: string;
  kind: NodeHandleKind;
  position: NodeHandlePosition;
  orderable?: boolean;
  maxConnections?: number;
};

export type NodeDefaultContext = {
  apiConfigs: ApiConfig[];
  localCacheServerUrl: string;
  initialContent?: string;
};

export type NodeConnectionPolicy = {
  allowMulti?: boolean;
  orderable?: boolean;
  maxConnections?: Record<string, number>;
};

export type NodeSpec = {
  type: NodeType;
  label: string;
  defaultSize: { w: number; h: number };
  handles: NodeHandleSpec[];
  policy?: NodeConnectionPolicy;
  createDefaultData?: (ctx: NodeDefaultContext) => NodeData;
};

const defaultTargetHandle = (): NodeHandleSpec => ({
  id: 'default',
  kind: 'target',
  position: 'left',
  orderable: true,
});

const defaultSourceHandle = (): NodeHandleSpec => ({
  id: 'default',
  kind: 'source',
  position: 'right',
});

const getDefaultChatModel = (apiConfigs: ApiConfig[]) => {
  return apiConfigs.find((config) => config.type === 'Chat')?.id || '';
};

export const NODE_REGISTRY: Record<NodeType, NodeSpec> = {
  'input-image': {
    type: 'input-image',
    label: '图片输入',
    defaultSize: { w: 260, h: 260 },
    handles: [defaultSourceHandle()],
  },
  'video-input': {
    type: 'video-input',
    label: '视频输入',
    defaultSize: { w: 360, h: 420 },
    handles: [defaultSourceHandle()],
  },
  'text-node': {
    type: 'text-node',
    label: '文字节点',
    defaultSize: { w: 280, h: 200 },
    handles: [defaultSourceHandle()],
    createDefaultData: (ctx) => ({ text: ctx.initialContent || '' }),
  },
  'grsai-chat': {
    type: 'grsai-chat',
    label: 'GRSAI \u63a5\u53e3',
    defaultSize: { w: 420, h: 560 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: (ctx) => ({
      model: 'gemini-3.1-pro',
      baseUrl: '/api/chat/messages',
      stream: true,
      systemPrompt: 'You are a helpful assistant.',
      inputText: ctx.initialContent || '',
      outputText: '',
      thinkingText: '',
      thinkingHidden: true,
      isProcessing: false,
      error: null,
      lastProcessed: null,
    }),
  },
  'codeproxy-chat': {
    type: 'codeproxy-chat',
    label: 'CodeProxy 接口',
    defaultSize: { w: 420, h: 520 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: (ctx) => ({
      model: 'gpt-5.4',
      baseUrl: '/api/chat/messages',
      systemPrompt: 'You are a helpful assistant.',
      inputText: ctx.initialContent || '',
      outputText: '',
      isProcessing: false,
      error: null,
      lastProcessed: null,
    }),
  },
  'script-beat': {
    type: 'script-beat',
    label: '剧本节拍',
    defaultSize: { w: 420, h: 520 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: (ctx) => ({
      model: getDefaultChatModel(ctx.apiConfigs),
      inputText: ctx.initialContent || '',
      promptTemplate:
        '你是资深编剧顾问。请把下面的剧本文本整理成清晰的“节拍列表”。\n\n要求：\n1. 输出中文。\n2. 每个节拍单独一行，按时间或情绪推进排序。\n3. 每行包含：节拍标题 + 一句动作/情绪说明。\n4. 不要输出额外解释，不要使用 Markdown 表格。\n\n原始文本：\n{{input}}',
      outputText: '',
      isProcessing: false,
      error: null,
      lastProcessed: null,
    }),
  },
  'element-extract': {
    type: 'element-extract',
    label: '\u5143\u7d20\u63d0\u53d6',
    defaultSize: { w: 420, h: 560 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: (ctx) => ({
      model: getDefaultChatModel(ctx.apiConfigs),
      inputText: ctx.initialContent || '',
      promptTemplate: DEFAULT_EXTRACT_ASSETS_TEMPLATE,
      outputText: '',
      thinkingText: '',
      thinkingHidden: true,
      isProcessing: false,
      error: null,
      lastProcessed: null,
    }),
  },
  'intelligent-episode': {
    type: 'intelligent-episode',
    label: '\u667a\u80fd\u5206\u96c6',
    defaultSize: { w: 420, h: 560 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: (ctx) => ({
      model: getDefaultChatModel(ctx.apiConfigs),
      inputText: ctx.initialContent || '',
      promptTemplate:
        '\u4f60\u662f\u8d44\u6df1\u7f16\u5267\u7edf\u7b79\u3002\u8bf7\u628a\u4e0b\u9762\u7684\u6545\u4e8b\u6216\u957f\u6587\u7d20\u6750\u62c6\u5206\u6210\u89c4\u8303\u7684\u5206\u96c6\u5927\u7eb2\u3002\n\n' +
        '\u8f93\u51fa\u89c4\u5219\uff1a\n' +
        '1. \u8f93\u51fa\u4e2d\u6587\u3002\n' +
        '2. \u5148\u8f93\u51fa `<!-- EPISODES: N -->`\u3002\n' +
        '3. \u6bcf\u96c6\u7528 `## \u7b2cN\u96c6 \u00b7 \u6807\u9898` \u683c\u5f0f\u3002\n' +
        '4. \u6bcf\u96c6\u5148\u5199 `\u3010\u5267\u60c5\u6982\u8981\u3011`\uff0c\u518d\u5217\u51fa 9 \u4e2a beat\u3002\n' +
        '5. \u6bcf\u4e2a beat \u7528 `### Beat X\uff1a\u6807\u9898` \u683c\u5f0f\uff0c\u4e0b\u65b9\u63a5 1 \u6bb5\u6b63\u6587\u3002\n' +
        '6. \u6bcf\u96c6\u4e4b\u95f4\u7528 `===` \u5206\u9694\u3002\n' +
        '7. \u4e0d\u8981\u8f93\u51fa\u591a\u4f59\u89e3\u91ca\u6216 Markdown \u8868\u683c\u3002\n\n' +
        '\u539f\u59cb\u7d20\u6750\uff1a\n{{input}}',
      outputText: '',
      thinkingText: '',
      thinkingHidden: true,
      isProcessing: false,
      error: null,
      lastProcessed: null,
    }),
  },
  'episode-splitter': {
    type: 'episode-splitter',
    label: '\u5206\u96c6\u62c6\u89e3',
    defaultSize: { w: 480, h: 620 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: (ctx) => ({
      inputText: ctx.initialContent || '',
      outputText: '',
      selectedEpisodeIndex: 0,
      selectedBeatIndex: 0,
      totalEpisodes: 0,
      lastParsed: null,
    }),
  },
  'asset-splitter': {
    type: 'asset-splitter',
    label: '\u5143\u7d20\u62c6\u89e3',
    defaultSize: { w: 520, h: 660 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: (ctx) => ({
      inputText: ctx.initialContent || '',
      outputText: '',
      selectedCategory: 'characters',
      selectedItemIndex: 0,
      totalItems: 0,
      lastParsed: null,
    }),
  },
  'asset-batch-generate': {
    type: 'asset-batch-generate',
    label: '\u5143\u7d20\u6279\u91cf\u51fa\u56fe',
    defaultSize: { w: 560, h: 760 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: (ctx) => ({
      inputText: ctx.initialContent || '',
      selectedCategory: 'characters',
      generatedCategory: 'characters',
      model: ctx.apiConfigs.find((config) => config.type === 'Image')?.id || '',
      ratio: '16:9',
      resolution: 'Auto',
      items: [],
      categoryItems: {
        characters: [],
        scenes: [],
        props: [],
      },
      imageUrls: [],
      categoryImageUrls: {
        characters: [],
        scenes: [],
        props: [],
      },
      selectedImageIndex: null,
      progress: 0,
      categoryProgress: {
        characters: 0,
        scenes: 0,
        props: 0,
      },
      isGenerating: false,
      categoryGenerating: {
        characters: false,
        scenes: false,
        props: false,
      },
      error: null,
      lastGenerated: null,
    }),
  },
  'nine-grid-splitter': {
    type: 'nine-grid-splitter',
    label: '\u4e5d\u5bab\u683c\u62c6\u89e3',
    defaultSize: { w: 540, h: 680 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: (ctx) => ({
      inputText: ctx.initialContent || '',
      outputText: '',
      selectedGridIndex: 0,
      selectedBeatIndex: 0,
      totalGrids: 0,
      lastParsed: null,
    }),
  },
  'nine-grid-reference-map': {
    type: 'nine-grid-reference-map',
    label: '\u4e5d\u5bab\u683c\u53c2\u8003\u5206\u914d',
    defaultSize: { w: 620, h: 760 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: (ctx) => ({
      inputText: ctx.initialContent || '',
      outputText: '',
      selectedBeatIndex: 0,
      mappings: [],
      totalBeats: 0,
      sourceSignature: '',
      lastMapped: null,
    }),
  },
  'nine-grid-generate': {
    type: 'nine-grid-generate',
    label: '\u4e5d\u5bab\u683c\u51fa\u56fe',
    defaultSize: { w: 560, h: 760 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: (ctx) => ({
      model: ctx.apiConfigs.find((config) => config.type === 'Image')?.id || '',
      inputText: ctx.initialContent || '',
      ratio: '16:9',
      resolution: 'Auto',
      taskIds: [],
      imageUrls: [],
      selectedImageIndex: null,
      selectedGridIndex: 0,
      totalBeats: 0,
      progress: 0,
      isGenerating: false,
      error: null,
      lastGenerated: null,
    }),
  },
  'nine-grid-board': {
    type: 'nine-grid-board',
    label: '\u4e5d\u5bab\u683c\u62fc\u677f',
    defaultSize: { w: 560, h: 760 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: () => ({
      imageUrl: '',
      imageUrls: [],
      title: '\u4e5d\u5bab\u683c\u62fc\u677f',
      tileSize: 240,
      gap: 16,
      isComposing: false,
      error: null,
      lastComposed: null,
    }),
  },
  'novel-input': {
    type: 'novel-input',
    label: '小说输入',
    defaultSize: { w: 400, h: 500 },
    handles: [defaultSourceHandle()],
    createDefaultData: () => ({ content: '' }),
  },
  'extract-characters-scenes': {
    type: 'extract-characters-scenes',
    label: '提取角色和场景',
    defaultSize: { w: 400, h: 500 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: (ctx) => ({
      model: getDefaultChatModel(ctx.apiConfigs),
      promptTemplate: DEFAULT_EXTRACT_ASSETS_TEMPLATE,
      analysisResults: null,
      lastAnalyzed: null,
    }),
  },
  'character-description': {
    type: 'character-description',
    label: '角色描述',
    defaultSize: { w: 400, h: 400 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: () => ({
      characterId: '',
      characterName: '',
      role: '',
      description: '',
      prompt: '',
      duration: '15s',
      style: 'none',
      mode: 'video',
      imageModel: '',
      imageRatio: '16:9',
      imageResolution: '2k',
      referenceImages: [],
    }),
  },
  'scene-description': {
    type: 'scene-description',
    label: '场景描述',
    defaultSize: { w: 400, h: 400 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: () => ({
      sceneId: '',
      sceneName: '',
      description: '',
      prompt: '',
      duration: '15s',
      style: 'none',
      mode: 'video',
      imageModel: '',
      imageRatio: '16:9',
      imageResolution: '2k',
      referenceImages: [],
      chatModel: '',
    }),
  },
  'create-character': {
    type: 'create-character',
    label: '创建角色',
    defaultSize: { w: 350, h: 300 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: () => ({
      name: '',
      startSecond: 1,
      endSecond: 3,
      isCreating: false,
      createProgress: 0,
      createError: null,
    }),
  },
  'create-scene': {
    type: 'create-scene',
    label: '创建场景',
    defaultSize: { w: 350, h: 300 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: () => ({
      name: '',
      timeRange: '',
    }),
  },
  'generate-character-image': {
    type: 'generate-character-image',
    label: '生成角色图片',
    defaultSize: { w: 400, h: 450 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: () => ({
      model: 'nano-banana',
      ratio: 'Auto',
      resolution: 'Auto',
      prompt: '',
      referenceImages: [],
      chatModel: '',
      imageUrls: [],
      selectedImageIndex: null,
      isGenerating: false,
      progress: 0,
      error: null,
      imageUrl: '',
    }),
  },
  'generate-scene-image': {
    type: 'generate-scene-image',
    label: '生成场景图片',
    defaultSize: { w: 400, h: 450 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: () => ({
      model: 'nano-banana',
      ratio: 'Auto',
      resolution: 'Auto',
      prompt: '',
      referenceImages: [],
      chatModel: '',
      imageUrls: [],
      selectedImageIndex: null,
      isGenerating: false,
      progress: 0,
      error: null,
      imageUrl: '',
    }),
  },
  'generate-character-video': {
    type: 'generate-character-video',
    label: '生成角色视频',
    defaultSize: { w: 400, h: 450 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: () => ({
      model: 'sora-2',
      duration: '15s',
      ratio: '16:9',
      videoPrompt: '',
      referenceImages: [],
      sourceType: '',
      sourceId: '',
      isGenerating: false,
      progress: 0,
      error: null,
      videoUrl: '',
    }),
  },
  'generate-scene-video': {
    type: 'generate-scene-video',
    label: '生成场景视频',
    defaultSize: { w: 400, h: 450 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: () => ({
      model: 'sora-2',
      duration: '15s',
      ratio: '16:9',
      videoPrompt: '',
      referenceImages: [],
      sourceType: '',
      sourceId: '',
      isGenerating: false,
      progress: 0,
      error: null,
      videoUrl: '',
    }),
  },
  'video-analyze': {
    type: 'video-analyze',
    label: '视频拆解 / 提示词反推',
    defaultSize: { w: 400, h: 500 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: () => ({
      model: 'gemini-3-pro',
      segmentDuration: 3,
      analysisMode: 'manual',
      voiceoverResults: [],
      analysisResults: [],
    }),
  },
  'storyboard-node': {
    type: 'storyboard-node',
    label: '智能分镜表',
    defaultSize: { w: 600, h: 500 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: () => ({
      projectTitle: '未命名分镜',
      shots: [],
    }),
  },
  'grsai-image': {
    type: 'grsai-image',
    label: 'GRSAI \u51fa\u56fe',
    defaultSize: { w: 420, h: 560 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
    createDefaultData: () => ({
      model: 'nano-banana-2',
      prompt: '',
      ratio: 'auto',
      imageSize: '1K',
      baseUrl: '/api/tasks/image',
      useProviderConfig: true,
      requestId: '',
      imageUrls: [],
      imageUrl: '',
      selectedImageIndex: 0,
      isGenerating: false,
      progress: 0,
      error: null,
      status: 'idle',
      lastGenerated: null,
    }),
  },
  'gen-image': {
    type: 'gen-image',
    label: 'AI 绘图',
    defaultSize: { w: 360, h: 340 },
    handles: [
      { ...defaultTargetHandle(), id: 'default', orderable: true },
      { id: 'oref', kind: 'target', position: 'left', orderable: true },
      { id: 'sref', kind: 'target', position: 'left', orderable: true },
      defaultSourceHandle(),
    ],
    createDefaultData: () => ({
      model: 'nano-banana',
      ratio: 'Auto',
      resolution: 'Auto',
      prompt: '',
    }),
  },
  'gen-video': {
    type: 'gen-video',
    label: 'AI 视频',
    defaultSize: { w: 420, h: 420 },
    handles: [
      defaultTargetHandle(),
      { id: 'veo_start', kind: 'target', position: 'left', orderable: false, maxConnections: 1 },
      { id: 'veo_end', kind: 'target', position: 'left', orderable: false, maxConnections: 1 },
      defaultSourceHandle(),
    ],
    createDefaultData: () => ({
      model: 'sora-2',
      duration: '5s',
      ratio: '16:9',
      videoPrompt: '',
    }),
  },
  'image-compare': {
    type: 'image-compare',
    label: '图像对比',
    defaultSize: { w: 400, h: 300 },
    handles: [
      { id: 'image-1', kind: 'target', position: 'left', orderable: false, maxConnections: 1 },
      { id: 'image-2', kind: 'target', position: 'left', orderable: false, maxConnections: 1 },
      defaultSourceHandle(),
    ],
  },
  preview: {
    type: 'preview',
    label: '预览窗口',
    defaultSize: { w: 320, h: 260 },
    handles: [defaultTargetHandle(), defaultSourceHandle()],
  },
  'local-save': {
    type: 'local-save',
    label: '保存到本地',
    defaultSize: { w: 320, h: 380 },
    handles: [defaultTargetHandle()],
    createDefaultData: (ctx) => ({
      serverUrl: ctx.localCacheServerUrl,
      savePath: '',
      subfolder: '',
      autoSave: false,
      serverStatus: 'unknown',
      lastSaved: null,
      savedFiles: [],
    }),
  },
  'camera-node': {
    type: 'camera-node',
    label: '摄影机控制',
    defaultSize: { w: 600, h: 360 },
    handles: [defaultSourceHandle()],
    createDefaultData: () => ({
      camera: '',
      lens: '',
      focalLength: '',
      aperture: '',
      outputPrompt: '',
    }),
  },
};

export const getNodeSpec = (type: NodeType) => NODE_REGISTRY[type];

export const NODE_MENU_ORDER: NodeType[] = [
  'input-image',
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
  'video-input',
  'video-analyze',
  'storyboard-node',
  'grsai-image',
  'gen-image',
  'gen-video',
  'image-compare',
  'preview',
  'local-save',
  'camera-node',
];

export const NODE_MENU_ITEMS = NODE_MENU_ORDER.map((type) => {
  const spec = NODE_REGISTRY[type];
  const categoryMap: Partial<Record<NodeType, string>> = {
    'input-image': 'core',
    'video-input': 'core',
    'text-node': 'core',
    preview: 'core',
    'local-save': 'core',
    'novel-input': 'core',
    'camera-node': 'camera',
    'grsai-chat': 'provider',
    'codeproxy-chat': 'provider',
    'grsai-image': 'provider',
    'script-beat': 'storyboard',
    'element-extract': 'storyboard',
    'intelligent-episode': 'storyboard',
    'episode-splitter': 'storyboard',
    'extract-characters-scenes': 'storyboard',
    'character-description': 'storyboard',
    'scene-description': 'storyboard',
    'storyboard-node': 'storyboard',
    'create-character': 'storyboard',
    'create-scene': 'storyboard',
    'asset-splitter': 'media',
    'video-analyze': 'media',
    'image-compare': 'media',
    'asset-batch-generate': 'generation',
    'generate-character-image': 'generation',
    'generate-scene-image': 'generation',
    'generate-character-video': 'generation',
    'generate-scene-video': 'generation',
    'gen-image': 'generation',
    'gen-video': 'generation',
    'nine-grid-splitter': 'grid',
    'nine-grid-reference-map': 'grid',
    'nine-grid-generate': 'grid',
    'nine-grid-board': 'grid',
  };

  const keywordMap: Partial<Record<NodeType, string[]>> = {
    'input-image': ['image', 'input', '图片', '输入'],
    'video-input': ['video', 'input', '视频', '输入'],
    'text-node': ['text', '文字'],
    preview: ['preview', '预览'],
    'local-save': ['save', 'download', '下载'],
    'novel-input': ['novel', '小说'],
    'camera-node': ['camera', '镜头'],
    'grsai-chat': ['grsai', 'chat'],
    'codeproxy-chat': ['codeproxy', 'chat'],
    'grsai-image': ['grsai', 'image'],
    'script-beat': ['script', 'beat', '剧本'],
    'element-extract': ['extract', '元素'],
    'intelligent-episode': ['episode', '分集'],
    'episode-splitter': ['splitter', '分集'],
    'extract-characters-scenes': ['character', 'scene', '提取'],
    'character-description': ['character', '角色'],
    'scene-description': ['scene', '场景'],
    'storyboard-node': ['storyboard', '分镜'],
    'asset-splitter': ['asset', 'media'],
    'video-analyze': ['video', 'analyze'],
    'image-compare': ['image', 'compare'],
    'asset-batch-generate': ['batch', 'generate'],
    'generate-character-image': ['character', 'image'],
    'generate-scene-image': ['scene', 'image'],
    'generate-character-video': ['character', 'video'],
    'generate-scene-video': ['scene', 'video'],
    'gen-image': ['image', '绘图'],
    'gen-video': ['video'],
    'nine-grid-splitter': ['grid', '九宫格'],
    'nine-grid-reference-map': ['grid', 'reference'],
    'nine-grid-generate': ['grid', 'generate'],
    'nine-grid-board': ['grid', 'board'],
  };

  return {
    type: spec.type,
    label: spec.label,
    category: categoryMap[type] || 'other',
    keywords: keywordMap[type] || [],
  };
});
