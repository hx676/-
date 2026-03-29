import type { ApiConfig } from '../../stores/apiConfigStore';
import type { ModelConfig, ProviderConfig } from '../../domains/ai/types';
const LEGACY_API_CONFIGS_KEY = 'paicanvas_api_configs';

const safeParse = (value: string | null): ApiConfig[] | null => {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : null;
  } catch (e) {
    return null;
  }
};

export const loadLegacyApiConfigs = (): ApiConfig[] | null => {
  try {
    return safeParse(localStorage.getItem(LEGACY_API_CONFIGS_KEY));
  } catch (e) {
    return null;
  }
};

const resolveProviderId = (config: ApiConfig): string => {
  const raw = `${config.id} ${config.modelName || ''} ${config.provider || ''}`.toLowerCase();
  if (raw.includes('codeproxy')) return 'codeproxy';
  if (raw.includes('gemini')) return 'google';
  if (raw.includes('deepseek')) return 'deepseek';
  if (raw.includes('midjourney') || raw.includes('mj')) return 'midjourney';
  if (raw.includes('jimeng')) return 'jimeng';
  if (raw.includes('veo')) return 'veo';
  if (raw.includes('grok')) return 'grok';
  if (raw.includes('sora')) return 'openai';
  return 'openai';
};

const resolveProviderName = (providerId: string): string => {
  switch (providerId) {
    case 'google':
      return 'Google/Gemini';
    case 'codeproxy':
      return 'CodeProxy';
    case 'deepseek':
      return 'DeepSeek';
    case 'midjourney':
      return 'Midjourney';
    case 'jimeng':
      return 'Jimeng';
    case 'veo':
      return 'Veo';
    case 'grok':
      return 'Grok';
    default:
      return 'OpenAI';
  }
};

export const migrateLegacyApiConfigs = (configs: ApiConfig[]) => {
  const providersMap = new Map<string, ProviderConfig>();
  const models: ModelConfig[] = [];

  configs.forEach((config) => {
    if (!config?.id) return;
    const providerId = resolveProviderId(config);
    if (!providersMap.has(providerId)) {
      providersMap.set(providerId, {
        id: providerId,
        name: resolveProviderName(providerId),
        baseUrl: '',
        apiType: providerId === 'codeproxy' ? 'anthropic-messages' : 'openai',
        enabled: true,
      });
    }

    models.push({
      id: config.id,
      providerId,
      type: (config.type || 'Chat') as string,
      modelName: config.modelName || config.id,
      displayName: config.provider,
      durations: config.durations,
      enabled: true,
    });
  });

  return {
    providers: Array.from(providersMap.values()),
    models,
  };
};

export const buildLegacyApiConfigs = (
  providers: ProviderConfig[],
  models: ModelConfig[],
): ApiConfig[] => {
  const providerMap = new Map(providers.map((p) => [p.id, p]));
  return models.map((model) => {
    const provider = providerMap.get(model.providerId);
    return {
      id: model.id,
      provider: model.displayName && model.displayName.trim() ? model.displayName : model.id,
      modelName: model.modelName,
      type: model.type,
      durations: model.durations,
      forceAsync: provider?.forceAsync,
      apiType: provider?.apiType,
      capabilityKey: `${provider?.id || 'provider'}.${String(model.type || 'model').toLowerCase()}`,
    } as ApiConfig;
  });
};
