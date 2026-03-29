import type { ModelLibraryEntry, RequestTemplate } from '../../domains/ai/types';

const buildChatTemplate = (): RequestTemplate => ({
  enabled: true,
  endpoint: '/v1/chat/completions',
  method: 'POST',
  bodyType: 'json',
  headers: { 'Content-Type': 'application/json' },
  body: {
    model: '{{modelName}}',
    messages: [{ role: 'user', content: '{{prompt}}' }],
    stream: false,
  },
});

const buildImageTemplate = (): RequestTemplate => ({
  enabled: true,
  endpoint: '/v1/images/generations',
  method: 'POST',
  bodyType: 'json',
  headers: { 'Content-Type': 'application/json' },
  body: {
    model: '{{modelName}}',
    prompt: '{{prompt}}',
    n: 1,
    size: '{{size}}',
  },
});

const buildGrsaiNanoBananaTemplate = (): RequestTemplate => ({
  enabled: true,
  endpoint: '/v1/draw/nano-banana',
  method: 'POST',
  bodyType: 'json',
  headers: {},
  query: {},
  files: {},
  body: {
    model: '{{modelName}}',
    prompt: '{{prompt}}',
    aspectRatio: '{{ratio}}',
    imageSize: '{{size}}',
    urls: '{{imageUrls}}',
    webHook: '-1',
    shutProgress: false,
  },
});

const buildVideoTemplate = (): RequestTemplate => ({
  enabled: true,
  endpoint: '/v1/video/generations',
  method: 'POST',
  bodyType: 'json',
  headers: { 'Content-Type': 'application/json' },
  body: {
    model: '{{modelName}}',
    prompt: '{{prompt}}',
    duration: '{{duration:number}}',
    ratio: '{{ratio}}',
    resolution: '{{resolution}}',
  },
});

const TAPNOW_MODEL_LIBRARY: Array<{
  id: string;
  type: ModelLibraryEntry['type'];
  durations?: string[];
}> = [
  { id: 'gpt-5.1', type: 'Chat' },
  { id: 'gpt-5.2', type: 'Chat' },
  { id: 'gpt-4o', type: 'Chat' },
  { id: 'deepseek-v3-1-250821', type: 'Chat' },
  { id: 'gemini-3-pro-preview', type: 'Chat' },
  { id: 'MJ V6', type: 'Image' },
  { id: 'gpt-4o-image', type: 'Image' },
  { id: 'gemini-3-pro-image-preview', type: 'Image' },
  { id: 'jimeng-4.5', type: 'Image' },
  { id: 'jimeng-4.1', type: 'Image' },
  { id: 'jimeng-4.0', type: 'Image' },
  { id: 'jimeng-3.1', type: 'Image' },
  { id: 'jimeng-3.0', type: 'Image' },
  { id: 'jimeng-2.1', type: 'Image' },
  { id: 'jimeng-xl-pro', type: 'Image' },
  { id: 'nanobananapro', type: 'Image' },
  { id: 'nanobanana', type: 'Image' },
  { id: 'sora-2', type: 'Video', durations: ['5s', '10s'] },
  { id: 'sora-2-pro', type: 'Video', durations: ['15s', '25s'] },
  { id: 'jimeng-video-3.5-pro', type: 'Video', durations: ['5s', '10s'] },
  { id: 'jimeng-video-veo3', type: 'Video', durations: ['8s'] },
  { id: 'jimeng-video-veo3.1', type: 'Video', durations: ['8s'] },
  { id: 'jimeng-video-sora2', type: 'Video', durations: ['4s', '8s', '12s'] },
  { id: 'jimeng-video-3.0-pro', type: 'Video', durations: ['5s', '10s'] },
  { id: 'jimeng-video-3.0', type: 'Video', durations: ['5s', '10s'] },
  { id: 'jimeng-video-3.0-fast', type: 'Video', durations: ['5s', '10s'] },
  { id: 'jimeng-video-2.0-pro', type: 'Video', durations: ['5s', '10s'] },
  { id: 'jimeng-video-2.0', type: 'Video', durations: ['5s', '10s'] },
  { id: 'grok-video-3', type: 'Video', durations: ['8s', '5s'] },
];

const resolveApiType = (modelId: string) => {
  if (modelId.startsWith('gemini')) return 'gemini';
  return 'openai';
};

export const DEFAULT_MODEL_LIBRARY: ModelLibraryEntry[] = TAPNOW_MODEL_LIBRARY.map((item): ModelLibraryEntry => {
  const requestTemplate =
    item.type === 'Video'
      ? buildVideoTemplate()
      : item.type === 'Image'
        ? buildImageTemplate()
        : buildChatTemplate();
  return {
    id: item.id,
    modelName: item.id,
    displayName: item.id,
    type: item.type,
    durations: item.durations,
    apiType: resolveApiType(item.id),
    requestTemplate,
    previewOverrideEnabled: false,
    previewOverridePatch: null,
    requestOverrideEnabled: false,
    requestOverridePatch: null,
  };
});

DEFAULT_MODEL_LIBRARY.push({
  id: 'grsai-nano-banana-2',
  modelName: 'nano-banana-2',
  displayName: 'GRSAI Nano Banana 2',
  type: 'Image',
  apiType: 'custom',
  requestTemplate: buildGrsaiNanoBananaTemplate(),
  asyncConfig: {
    enabled: true,
    requestIdPaths: ['data.id', 'id'],
    pollIntervalMs: 1500,
    maxAttempts: 200,
    statusRequest: {
      enabled: true,
      endpoint: '/v1/draw/result',
      method: 'POST',
      bodyType: 'json',
      headers: {},
      body: {
        id: '{{requestId}}',
      },
    },
    statusPath: 'data.status',
    successValues: ['succeeded'],
    failureValues: ['failed', 'error', 'canceled'],
    outputsRequest: {
      enabled: true,
      endpoint: '/v1/draw/result',
      method: 'POST',
      bodyType: 'json',
      headers: {},
      body: {
        id: '{{requestId}}',
      },
    },
    outputsPath: 'data.results',
    outputsUrlField: 'url',
    errorPath: 'data.error',
  },
  previewOverrideEnabled: false,
  previewOverridePatch: null,
  requestOverrideEnabled: false,
  requestOverridePatch: null,
});
