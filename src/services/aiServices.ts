export type ApiConfigType = 'Chat' | 'Image' | 'Video' | string;

export type ApiConfigEntry = {
  id: string;
  provider: string;
  modelName: string;
  type: ApiConfigType;
  durations?: string[];
  [key: string]: unknown;
};

export const JIMENG_API_BASE_URL = 'https://ep-20241223151806-n2596.volces.com';
export const JIMENG_SESSION_ID = '7a16459fbd65d9c87b4ea44d3318f5fa';

export const DEFAULT_API_CONFIGS: ApiConfigEntry[] = [
  {
    id: 'codeproxy-gpt-5-4',
    provider: 'CodeProxy GPT-5.4',
    modelName: 'gpt-5.4',
    type: 'Chat',
    apiType: 'anthropic-messages',
    capabilityKey: 'chat.codeproxy',
  },
  {
    id: 'gemini-3-pro',
    provider: 'Gemini 3 Pro',
    modelName: 'gemini-3-pro-preview',
    type: 'Chat',
    capabilityKey: 'chat.google',
  },
  {
    id: 'gpt-5-1',
    provider: 'GPT 5.1',
    modelName: 'gpt-5.1',
    type: 'Chat',
    capabilityKey: 'chat.openai',
  },
  {
    id: 'gpt-5-2',
    provider: 'GPT 5.2',
    modelName: 'gpt-5.2',
    type: 'Chat',
    capabilityKey: 'chat.openai',
  },
  {
    id: 'deepseek-v3',
    provider: 'DeepSeek V3',
    modelName: 'deepseek-v3-1-250821',
    type: 'Chat',
    capabilityKey: 'chat.deepseek',
  },
  {
    id: 'gpt-4o',
    provider: 'GPT-4o',
    modelName: 'gpt-4o',
    type: 'Chat',
    capabilityKey: 'chat.openai',
  },

  {
    id: 'nano-banana',
    provider: 'Nano Banana',
    modelName: 'nano-banana',
    type: 'Image',
    capabilityKey: 'image.nano-banana',
  },
  {
    id: 'nano-banana-2',
    provider: 'Nano Banana 2',
    modelName: 'nano-banana-2',
    type: 'Image',
    capabilityKey: 'image.nano-banana',
  },
  {
    id: 'gpt-image',
    provider: 'GPT-4o Image',
    modelName: 'gpt-4o-image',
    type: 'Image',
    capabilityKey: 'image.openai',
  },
  {
    id: 'gpt-image-1.5',
    provider: 'GPT Image 1.5',
    modelName: 'gpt-image-1.5',
    type: 'Image',
    capabilityKey: 'image.openai',
  },
  {
    id: 'flux-kontext',
    provider: 'Flux Kontext',
    modelName: 'flux-kontext-pro',
    type: 'Image',
    capabilityKey: 'image.flux',
  },
  {
    id: 'mj-v6',
    provider: 'Midjourney',
    modelName: 'MJ V6',
    type: 'Image',
    capabilityKey: 'image.midjourney',
  },
  {
    id: 'jimeng-4.5',
    provider: 'Jimeng 4.5',
    modelName: 'jimeng-4.5',
    type: 'Image',
    capabilityKey: 'image.jimeng',
  },
  {
    id: 'jimeng-4.1',
    provider: 'Jimeng 4.1',
    modelName: 'jimeng-4.1',
    type: 'Image',
    capabilityKey: 'image.jimeng',
  },
  {
    id: 'jimeng-3.1',
    provider: 'Jimeng 3.1',
    modelName: 'jimeng-3.1',
    type: 'Image',
    capabilityKey: 'image.jimeng',
  },

  {
    id: 'sora-2',
    provider: 'Sora 2',
    modelName: 'sora-2',
    type: 'Video',
    capabilityKey: 'video.openai',
    durations: ['5s', '10s', '15s'],
  },
  {
    id: 'sora-2-pro',
    provider: 'Sora 2 Pro',
    modelName: 'sora-2-pro',
    type: 'Video',
    capabilityKey: 'video.openai',
    durations: ['15s', '25s'],
  },
  {
    id: 'google-veo3',
    provider: 'Google Veo 3',
    modelName: 'veo3.1-components',
    type: 'Video',
    capabilityKey: 'video.veo',
    durations: ['8s'],
  },
  {
    id: 'google-veo3.1',
    provider: 'Google Veo 3.1',
    modelName: 'veo3.1',
    type: 'Video',
    capabilityKey: 'video.veo',
    durations: ['8s'],
  },
  {
    id: 'grok-3',
    provider: 'Grok3 Video',
    modelName: 'grok-video-3',
    type: 'Video',
    capabilityKey: 'video.grok',
    durations: ['8s', '5s'],
  },
];

export const DELETED_MODEL_IDS: string[] = [
  'gemini-image',
  'qwen-image',
  'doubao-seedream',
  'jimeng',
  'hailuo-02',
  'kling-v1-6',
  'wan-2.5',
];

export const cloneDefaultApiConfigs = (): ApiConfigEntry[] =>
  DEFAULT_API_CONFIGS.map((config) => ({ ...config }));

export const postJson = async (
  url: string,
  payload: unknown,
  extraHeaders: Record<string, string> = {},
): Promise<Response> => {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
    body: JSON.stringify(payload),
  });
  return res;
};

export const postForm = async (
  url: string,
  formData: FormData,
  extraHeaders: Record<string, string> = {},
): Promise<Response> => {
  const res = await fetch(url, {
    method: 'POST',
    headers: { ...extraHeaders },
    body: formData,
  });
  return res;
};
