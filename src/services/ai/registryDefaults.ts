import type { ModelConfig, ModelType, ProviderConfig } from '../../domains/ai/types';
import { JIMENG_API_BASE_URL } from '../aiServices';

// 根据供应商 ID 和模型名解析 providerId
const resolveProviderId = (id: string, modelName?: string): string => {
  const raw = `${id} ${modelName || ''}`.toLowerCase();
  if (raw.includes('codeproxy')) return 'codeproxy';
  if (raw.includes('gemini')) return 'google';
  if (raw.includes('deepseek')) return 'deepseek';
  if (raw.includes('mj')) return 'midjourney';
  if (raw.includes('jimeng')) return 'jimeng';
  if (raw.includes('veo')) return 'veo';
  if (raw.includes('grok')) return 'grok';
  if (raw.includes('sora')) return 'openai';
  return 'openai';
};

// 所有默认支持的供应商列表（baseUrl 与 CherryStudio SYSTEM_PROVIDERS_CONFIG 保持一致）
export const DEFAULT_PROVIDERS: ProviderConfig[] = [
  {
    id: 'codeproxy',
    name: 'CodeProxy',
    baseUrl: 'https://codeproxy.dev/v1',
    apiType: 'openai',
    enabled: true,
  },
  {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com',
    apiType: 'openai',
    enabled: true,
  },
  {
    id: 'google',
    name: 'Google / Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com',
    apiType: 'openai',
    enabled: true,
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com',
    apiType: 'openai',
    enabled: true,
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    baseUrl: 'https://api.anthropic.com',
    apiType: 'anthropic-messages',
    enabled: true,
  },
  {
    id: 'midjourney',
    name: 'Midjourney',
    baseUrl: '',
    apiType: 'openai',
    enabled: true,
  },
  {
    id: 'jimeng',
    name: '即梦 Jimeng',
    baseUrl: JIMENG_API_BASE_URL,
    apiType: 'openai',
    enabled: true,
  },
  {
    id: 'veo',
    name: 'Google Veo',
    baseUrl: 'https://generativelanguage.googleapis.com',
    apiType: 'openai',
    enabled: true,
  },
  {
    id: 'grok',
    name: 'Grok',
    baseUrl: 'https://api.x.ai',
    apiType: 'openai',
    enabled: true,
  },
  {
    id: 'bizyair',
    name: 'BizyAir',
    baseUrl: '/api',
    apiType: 'modelscope',
    forceAsync: true,
    enabled: true,
  },
  {
    id: 'modelscope',
    name: 'ModelScope',
    baseUrl: 'https://api-inference.modelscope.cn/v1/',
    apiType: 'openai',
    enabled: true,
  },
  {
    id: 'siliconflow',
    name: 'SiliconFlow',
    baseUrl: 'https://api.siliconflow.cn',
    apiType: 'openai',
    enabled: true,
  },
  {
    id: 'local-comfyui',
    name: 'Local ComfyUI',
    baseUrl: '',
    apiType: 'openai',
    enabled: true,
  },
  {
    id: 'grsai',
    name: 'GRSAI',
    baseUrl: '/api',
    apiType: 'custom',
    forceAsync: true,
    enabled: true,
  },
  // ── 以下为扩展供应商（默认 OFF，用户自行开启）──
  {
    id: 'moonshot',
    name: 'Moonshot (Kimi)',
    baseUrl: 'https://api.moonshot.cn',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'zhipu',
    name: '智谱 GLM',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4/',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'dashscope',
    name: '阿里云 DashScope (Qwen)',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1/',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'doubao',
    name: '字节跳动 豆包',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3/',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'minimax',
    name: 'MiniMax (国内)',
    baseUrl: 'https://api.minimaxi.com/v1/',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'minimax-global',
    name: 'MiniMax (全球)',
    baseUrl: 'https://api.minimax.io/v1/',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'hunyuan',
    name: '腾讯 混元',
    baseUrl: 'https://api.hunyuan.cloud.tencent.com',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'yi',
    name: '零一万物 Yi',
    baseUrl: 'https://api.lingyiwanwu.com',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'stepfun',
    name: 'StepFun (阶跃星辰)',
    baseUrl: 'https://api.stepfun.com',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'baichuan',
    name: '百川智能',
    baseUrl: 'https://api.baichuan-ai.com',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    baseUrl: 'https://api.mistral.ai',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'groq',
    name: 'Groq',
    baseUrl: 'https://api.groq.com/openai',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'together',
    name: 'Together AI',
    baseUrl: 'https://api.together.xyz',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'perplexity',
    name: 'Perplexity AI',
    baseUrl: 'https://api.perplexity.ai/',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1/',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'aihubmix',
    name: 'AiHubMix',
    baseUrl: 'https://aihubmix.com',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: '302ai',
    name: '302.AI',
    baseUrl: 'https://api.302.ai',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'github',
    name: 'GitHub Models',
    baseUrl: 'https://models.github.ai/inference',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'silicon',
    name: 'SiliconFlow (原版)',
    baseUrl: 'https://api.siliconflow.cn',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'ppio',
    name: 'PPIO',
    baseUrl: 'https://api.ppinfra.com/v3/openai/',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'fireworks',
    name: 'Fireworks AI',
    baseUrl: 'https://api.fireworks.ai/inference',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'hyperbolic',
    name: 'Hyperbolic',
    baseUrl: 'https://api.hyperbolic.xyz',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'cerebras',
    name: 'Cerebras AI',
    baseUrl: 'https://api.cerebras.ai/v1',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'nvidia',
    name: 'NVIDIA NIM',
    baseUrl: 'https://integrate.api.nvidia.com',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'voyageai',
    name: 'VoyageAI',
    baseUrl: 'https://api.voyageai.com',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'jina',
    name: 'Jina AI',
    baseUrl: 'https://api.jina.ai',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'ollama',
    name: 'Ollama (本地)',
    baseUrl: 'http://localhost:11434',
    apiType: 'openai',
    enabled: false,
  },
  {
    id: 'lmstudio',
    name: 'LM Studio (本地)',
    baseUrl: 'http://localhost:1234',
    apiType: 'openai',
    enabled: false,
  },
];

// ── 各供应商的默认模型原始素材 ──
// 数据来源：CherryStudio provider presets (经筛选整理)

type RawModel = { id: string; name: string; type?: ModelType };

// OpenAI 默认模型列表
const OPENAI_MODELS: RawModel[] = [
  { id: 'gpt-5.1', name: 'GPT-5.1' },
  { id: 'gpt-5', name: 'GPT-5' },
  { id: 'gpt-4.1', name: 'GPT-4.1' },
  { id: 'gpt-4o', name: 'GPT-4o' },
  { id: 'gpt-4o-mini', name: 'GPT-4o mini' },
  { id: 'o4-mini', name: 'o4-mini' },
  { id: 'o3', name: 'o3' },
  { id: 'o1', name: 'o1' },
  { id: 'gpt-image-1', name: 'GPT Image 1', type: 'Image' },
];

// Google Gemini 默认模型列表
const GOOGLE_MODELS: RawModel[] = [
  { id: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro Preview' },
  { id: 'gemini-3-pro-preview', name: 'Gemini 3 Pro Preview' },
  { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro' },
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash' },
  { id: 'gemini-2.5-flash-preview-05-20', name: 'Gemini 2.5 Flash (May)' },
  { id: 'gemini-2.5-pro-preview-06-05', name: 'Gemini 2.5 Pro (Jun)' },
  { id: 'gemini-3-pro-image-preview', name: 'Gemini 3 Pro Image', type: 'Image' },
  { id: 'gemini-2.5-flash-image-preview', name: 'Gemini 2.5 Flash Image', type: 'Image' },
];

// Anthropic Claude 默认模型列表
const ANTHROPIC_MODELS: RawModel[] = [
  { id: 'claude-opus-4-6', name: 'Claude Opus 4.6' },
  { id: 'claude-sonnet-4-6', name: 'Claude Sonnet 4.6' },
  { id: 'claude-opus-4-5', name: 'Claude Opus 4.5' },
  { id: 'claude-sonnet-4-5', name: 'Claude Sonnet 4.5' },
  { id: 'claude-haiku-4-5', name: 'Claude Haiku 4.5' },
  { id: 'claude-opus-4-20250514', name: 'Claude Opus 4 (May)' },
  { id: 'claude-sonnet-4-20250514', name: 'Claude Sonnet 4 (May)' },
];

// DeepSeek 默认模型
const DEEPSEEK_MODELS: RawModel[] = [
  { id: 'deepseek-chat', name: 'DeepSeek Chat' },
  { id: 'deepseek-reasoner', name: 'DeepSeek Reasoner' },
  { id: 'deepseek-ai/DeepSeek-V3.2', name: 'DeepSeek V3.2' },
  { id: 'deepseek-v3-1-250821', name: 'DeepSeek V3.1' },
];

// Grok (xAI) 默认模型
const GROK_MODELS: RawModel[] = [
  { id: 'grok-3', name: 'Grok 3' },
  { id: 'grok-3-mini', name: 'Grok 3 Mini' },
  { id: 'grok-2-vision-1212', name: 'Grok 2 Vision' },
  { id: 'grok-2-image-1212', name: 'Grok 2 Image', type: 'Image' },
];

// Moonshot / Kimi 默认模型
const MOONSHOT_MODELS: RawModel[] = [
  { id: 'kimi-k2-0711-preview', name: 'Kimi K2' },
  { id: 'moonshot-v1-auto', name: 'Moonshot v1 Auto' },
  { id: 'moonshot-v1-8k', name: 'Moonshot v1 8K' },
  { id: 'moonshot-v1-32k', name: 'Moonshot v1 32K' },
  { id: 'moonshot-v1-128k', name: 'Moonshot v1 128K' },
];

// 智谱 GLM 默认模型
const ZHIPU_MODELS: RawModel[] = [
  { id: 'glm-5', name: 'GLM-5' },
  { id: 'glm-4.7', name: 'GLM-4.7' },
  { id: 'glm-4.6', name: 'GLM-4.6' },
  { id: 'glm-4.5', name: 'GLM-4.5' },
  { id: 'glm-4.5-flash', name: 'GLM-4.5 Flash' },
  { id: 'glm-4.5-air', name: 'GLM-4.5 Air' },
  { id: 'glm-4.6v', name: 'GLM-4.6V' },
];

// 阿里 Qwen 默认模型
const QWEN_MODELS: RawModel[] = [
  { id: 'qwen3-235b-a22b', name: 'Qwen3 235B A22B' },
  { id: 'qwen3-30b-a3b', name: 'Qwen3 30B A3B' },
  { id: 'qwen3-14b', name: 'Qwen3 14B' },
  { id: 'qwen3-8b', name: 'Qwen3 8B' },
  { id: 'qwen-plus', name: 'Qwen Plus' },
  { id: 'qwen-turbo', name: 'Qwen Turbo' },
  { id: 'qwen-long', name: 'Qwen Long' },
  { id: 'qwq-plus', name: 'QwQ Plus' },
];

// 字节跳动 豆包
const DOUBAO_MODELS: RawModel[] = [
  { id: 'doubao-1-5-pro-256k-250115', name: 'Doubao 1.5 Pro 256K' },
  { id: 'doubao-1-5-vision-pro-32k-250115', name: 'Doubao 1.5 Vision Pro' },
  { id: 'doubao-1-5-lite-32k-250115', name: 'Doubao 1.5 Lite 32K' },
  { id: 'deepseek-r1-250120', name: 'DeepSeek R1 (豆包)' },
  { id: 'doubao-image-aec-xl-250408', name: 'Doubao Image AEC XL', type: 'Image' },
];

// MiniMax
const MINIMAX_MODELS: RawModel[] = [
  { id: 'MiniMax-Text-01', name: 'MiniMax Text 01' },
  { id: 'MiniMax-VL-01', name: 'MiniMax VL 01' },
  { id: 'abab6.5s-chat', name: 'ABAB 6.5s' },
  { id: 'abab6.5-chat', name: 'ABAB 6.5' },
];

// 腾讯 混元
const HUNYUAN_MODELS: RawModel[] = [
  { id: 'hunyuan-turbos-latest', name: 'Hunyuan Turbos' },
  { id: 'hunyuan-t1-latest', name: 'Hunyuan T1' },
  { id: 'hunyuan-standard', name: 'Hunyuan Standard' },
  { id: 'hunyuan-lite', name: 'Hunyuan Lite' },
];

// SiliconFlow
const SILICONFLOW_MODELS: RawModel[] = [
  { id: 'deepseek-ai/DeepSeek-V3.2', name: 'DeepSeek V3.2' },
  { id: 'deepseek-ai/DeepSeek-R1', name: 'DeepSeek R1' },
  { id: 'Qwen/Qwen3-235B-A22B', name: 'Qwen3 235B A22B' },
  { id: 'Qwen/Qwen3-30B-A3B', name: 'Qwen3 30B A3B' },
  { id: 'Qwen/Qwen3-8B', name: 'Qwen3 8B' },
  { id: 'THUDM/glm-4-9b-chat', name: 'GLM-4 9B' },
  { id: 'BAAI/bge-m3', name: 'BGE M3', type: 'Embedding' },
];

// Mistral AI
const MISTRAL_MODELS: RawModel[] = [
  { id: 'mistral-large-latest', name: 'Mistral Large' },
  { id: 'mistral-small-latest', name: 'Mistral Small' },
  { id: 'codestral-latest', name: 'Codestral' },
  { id: 'open-mistral-nemo', name: 'Mistral Nemo' },
  { id: 'pixtral-large-latest', name: 'Pixtral Large' },
];

// Groq
const GROQ_MODELS: RawModel[] = [
  { id: 'llama-3.3-70b-versatile', name: 'Llama 3.3 70B' },
  { id: 'llama-3.1-8b-instant', name: 'Llama 3.1 8B' },
  { id: 'deepseek-r1-distill-llama-70b', name: 'DeepSeek R1 Distill 70B' },
  { id: 'gemma2-9b-it', name: 'Gemma2 9B' },
];

// Together AI
const TOGETHER_MODELS: RawModel[] = [
  { id: 'meta-llama/Llama-3.2-90B-Vision-Instruct-Turbo', name: 'Llama 3.2 90B Vision' },
  { id: 'meta-llama/Llama-3.2-11B-Vision-Instruct-Turbo', name: 'Llama 3.2 11B Vision' },
  { id: 'google/gemma-2-27b-it', name: 'Gemma 2 27B' },
  { id: 'google/gemma-2-9b-it', name: 'Gemma 2 9B' },
];

// Perplexity
const PERPLEXITY_MODELS: RawModel[] = [
  { id: 'sonar-pro', name: 'Sonar Pro' },
  { id: 'sonar', name: 'Sonar' },
  { id: 'sonar-reasoning-pro', name: 'Sonar Reasoning Pro' },
  { id: 'sonar-reasoning', name: 'Sonar Reasoning' },
];

// OpenRouter
const OPENROUTER_MODELS: RawModel[] = [
  { id: 'openai/gpt-4o', name: 'GPT-4o via OpenRouter' },
  { id: 'anthropic/claude-3.5-sonnet', name: 'Claude 3.5 Sonnet via OpenRouter' },
  { id: 'google/gemini-2.5-pro', name: 'Gemini 2.5 Pro via OpenRouter' },
  { id: 'deepseek/deepseek-chat', name: 'DeepSeek Chat via OpenRouter' },
  { id: 'meta-llama/llama-3.3-70b-instruct', name: 'Llama 3.3 70B via OpenRouter' },
];

// AiHubMix（中转站）
const AIHUBMIX_MODELS: RawModel[] = [
  { id: 'gpt-5', name: 'GPT-5' },
  { id: 'gpt-4.1', name: 'GPT-4.1' },
  { id: 'gpt-4o', name: 'GPT-4o' },
  { id: 'o4-mini', name: 'o4-mini' },
  { id: 'o3', name: 'o3' },
  { id: 'claude-sonnet-4-20250514', name: 'Claude Sonnet 4' },
  { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro' },
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash' },
  { id: 'DeepSeek-V3', name: 'DeepSeek V3' },
  { id: 'gpt-image-1', name: 'GPT Image 1', type: 'Image' },
];

// 302.AI（中转站）
const AI302_MODELS: RawModel[] = [
  { id: 'gpt-4.1', name: 'GPT-4.1' },
  { id: 'o4-mini', name: 'o4-mini' },
  { id: 'o3', name: 'o3' },
  { id: 'deepseek-chat', name: 'DeepSeek Chat' },
  { id: 'deepseek-reasoner', name: 'DeepSeek Reasoner' },
  { id: 'gemini-2.5-flash-preview-05-20', name: 'Gemini 2.5 Flash' },
  { id: 'gemini-2.5-pro-preview-06-05', name: 'Gemini 2.5 Pro' },
  { id: 'claude-sonnet-4-20250514', name: 'Claude Sonnet 4' },
  { id: 'claude-opus-4-20250514', name: 'Claude Opus 4' },
  { id: 'qwen3-235b-a22b', name: 'Qwen3 235B' },
];

// CodeProxy 默认模型
const CODEPROXY_MODELS: RawModel[] = [
  { id: 'grok-4', name: 'Grok 4 (推荐)' },
  { id: 'gpt-5.4', name: 'GPT-5.4' },
  { id: 'gpt-5.3', name: 'GPT-5.3' },
  { id: 'gpt-5.3-codex', name: 'GPT-5.3 Codex' },
  { id: 'gpt-5.2', name: 'GPT-5.2' },
  { id: 'gpt-5.2-codex', name: 'GPT-5.2 Codex' },
  { id: 'gpt-5.1-codex-max', name: 'GPT-5.1 Codex Max' },
  { id: 'gpt-5.1-codex', name: 'GPT-5.1 Codex' },
  { id: 'gpt-5.1', name: 'GPT-5.1' },
  { id: 'gpt-5.1-codex-mini', name: 'GPT-5.1 Codex Mini' },
  { id: 'gpt-5', name: 'GPT-5' },
];

// 百川智能
const BAICHUAN_MODELS: RawModel[] = [
  { id: 'Baichuan4-Turbo-Latest', name: 'Baichuan4 Turbo' },
  { id: 'Baichuan4-Air', name: 'Baichuan4 Air' },
  { id: 'Baichuan3-Turbo', name: 'Baichuan3 Turbo' },
];

// 零一万物 Yi
const YI_MODELS: RawModel[] = [
  { id: 'yi-lightning', name: 'Yi Lightning' },
  { id: 'yi-vision-v2', name: 'Yi Vision V2' },
  { id: 'yi-medium', name: 'Yi Medium' },
];

// StepFun 阶跃星辰
const STEPFUN_MODELS: RawModel[] = [
  { id: 'step-2', name: 'Step 2' },
  { id: 'step-1-8k', name: 'Step 1 8K' },
  { id: 'step-1v-8k', name: 'Step 1V 8K' },
];

// ── 按供应商 ID 分组的全局模型注册表 ──
export const DEFAULT_MODELS_BY_PROVIDER: Record<string, RawModel[]> = {
  openai: OPENAI_MODELS,
  google: GOOGLE_MODELS,
  anthropic: ANTHROPIC_MODELS,
  deepseek: DEEPSEEK_MODELS,
  grok: GROK_MODELS,
  moonshot: MOONSHOT_MODELS,
  zhipu: ZHIPU_MODELS,
  dashscope: QWEN_MODELS,
  doubao: DOUBAO_MODELS,
  minimax: MINIMAX_MODELS,
  hunyuan: HUNYUAN_MODELS,
  siliconflow: SILICONFLOW_MODELS,
  mistral: MISTRAL_MODELS,
  groq: GROQ_MODELS,
  together: TOGETHER_MODELS,
  perplexity: PERPLEXITY_MODELS,
  openrouter: OPENROUTER_MODELS,
  aihubmix: AIHUBMIX_MODELS,
  '302ai': AI302_MODELS,
  codeproxy: CODEPROXY_MODELS,
  baichuan: BAICHUAN_MODELS,
  yi: YI_MODELS,
  stepfun: STEPFUN_MODELS,
};

// ── 构建 ModelConfig 数组 ──
export const buildDefaultModels = (
  entries: Array<{ id: string; modelName?: string; type?: string; durations?: string[]; providerId?: string; displayName?: string }>,
): ModelConfig[] =>
  entries.map((entry) => {
    const type = (entry.type || 'Chat') as ModelType;
    return {
      id: entry.id,
      // 优先用 entries 中的 providerId，没有则用旧的 resolveProviderId 逻辑推断
      providerId: entry.providerId ?? resolveProviderId(entry.id, entry.modelName),
      type,
      modelName: entry.modelName || entry.id,
      displayName: entry.displayName,  // 带入 displayName
      durations: entry.durations,
      enabled: true,
    };
  });

// ── 按供应商 ID 获取对应的默认 ModelConfig 列表 ──
export const buildProviderDefaultModels = (providerId: string): ModelConfig[] => {
  const rawList = DEFAULT_MODELS_BY_PROVIDER[providerId] || [];
  return rawList.map((raw) => ({
    id: `${providerId}:${raw.id}`,    // 供应商唯一 ID 前缀，防止多个供应商同一模型 ID 冲突
    providerId,
    type: raw.type ?? 'Chat',
    modelName: raw.id,                // 实际调用用的模型名
    displayName: raw.name,
    enabled: true,
  }));
};

// ── DEFAULT_API_CONFIGS 是 modelStore 里 buildDefaultModels 所用的原始模型列表 ──
// 把所有供应商的模型平铺成一份列表，用于初始化
export const DEFAULT_API_CONFIGS: Array<{ id: string; modelName?: string; type?: string; providerId?: string; displayName?: string }> = [
  // ── OpenAI ──
  ...OPENAI_MODELS.map(m => ({ id: `openai:${m.id}`, modelName: m.id, type: m.type ?? 'Chat', providerId: 'openai', displayName: m.name })),
  // ── Google ──
  ...GOOGLE_MODELS.map(m => ({ id: `google:${m.id}`, modelName: m.id, type: m.type ?? 'Chat', providerId: 'google', displayName: m.name })),
  // ── Anthropic ──
  ...ANTHROPIC_MODELS.map(m => ({ id: `anthropic:${m.id}`, modelName: m.id, type: m.type ?? 'Chat', providerId: 'anthropic', displayName: m.name })),
  // ── DeepSeek ──
  ...DEEPSEEK_MODELS.map(m => ({ id: `deepseek:${m.id}`, modelName: m.id, type: m.type ?? 'Chat', providerId: 'deepseek', displayName: m.name })),
  // ── Grok ──
  ...GROK_MODELS.map(m => ({ id: `grok:${m.id}`, modelName: m.id, type: m.type ?? 'Chat', providerId: 'grok', displayName: m.name })),
  // ── 302AI ──
  ...AI302_MODELS.map(m => ({ id: `302ai:${m.id}`, modelName: m.id, type: m.type ?? 'Chat', providerId: '302ai', displayName: m.name })),
  // ── CodeProxy ──
  ...CODEPROXY_MODELS.map(m => ({ id: `codeproxy:${m.id}`, modelName: m.id, type: m.type ?? 'Chat', providerId: 'codeproxy', displayName: m.name })),
  // ── Midjourney / Jimeng / Veo keep their legacy IDs ──
  { id: 'MJ V6', modelName: 'MJ V6', type: 'Image', providerId: 'midjourney', displayName: 'MJ V6' },
  { id: 'nano-banana', modelName: 'nano-banana', type: 'Image', providerId: 'bizyair', displayName: 'Nano Banana' },
  { id: 'nano-banana-2', modelName: 'nano-banana-2', type: 'Image', providerId: 'bizyair', displayName: 'Nano Banana 2' },
  { id: 'gpt-4o-image', modelName: 'gpt-4o-image', type: 'Image', providerId: 'openai', displayName: 'GPT-4o Image' },
  { id: 'flux-kontext-pro', modelName: 'flux-kontext-pro', type: 'Image', providerId: 'openai', displayName: 'FLUX Kontext Pro' },
  { id: 'jimeng-4.5', modelName: 'jimeng-4.5', type: 'Image', providerId: 'jimeng', displayName: '即梦 4.5' },
  { id: 'jimeng-4.1', modelName: 'jimeng-4.1', type: 'Image', providerId: 'jimeng', displayName: '即梦 4.1' },
  { id: 'jimeng-4.0', modelName: 'jimeng-4.0', type: 'Image', providerId: 'jimeng', displayName: '即梦 4.0' },
  { id: 'jimeng-3.1', modelName: 'jimeng-3.1', type: 'Image', providerId: 'jimeng', displayName: '即梦 3.1' },
  { id: 'jimeng-video-3.5-pro', modelName: 'jimeng-video-3.5-pro', type: 'Video', providerId: 'jimeng', displayName: '即梦视频 3.5 Pro' },
  { id: 'jimeng-video-veo3', modelName: 'jimeng-video-veo3', type: 'Video', providerId: 'jimeng', displayName: '即梦视频 Veo3' },
  { id: 'jimeng-video-sora2', modelName: 'jimeng-video-sora2', type: 'Video', providerId: 'jimeng', displayName: '即梦视频 Sora2' },
  { id: 'sora-2', modelName: 'sora-2', type: 'Video', providerId: 'openai', displayName: 'Sora 2' },
  { id: 'sora-2-pro', modelName: 'sora-2-pro', type: 'Video', providerId: 'openai', displayName: 'Sora 2 Pro' },
  { id: 'grok-video-3', modelName: 'grok-video-3', type: 'Video', providerId: 'grok', displayName: 'Grok Video 3' },
  { id: 'gemini-3-pro-preview', modelName: 'gemini-3-pro-preview', type: 'Chat', providerId: 'google', displayName: 'Gemini 3 Pro Preview' },
];
