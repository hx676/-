import type { ApiConfig } from '../stores/apiConfigStore';

export const formatApiConfigLabel = (config?: ApiConfig | null) => {
  if (!config) return 'Model';

  const primary = config.provider || config.id || config.modelName || 'Model';
  const details = [
    config.modelName && config.modelName !== primary ? config.modelName : '',
    config.id && config.id !== primary && config.id !== config.modelName ? config.id : '',
    typeof config.capabilityKey === 'string' ? config.capabilityKey : '',
  ].filter(Boolean);

  return details.length > 0 ? `${primary} (${details.join(' | ')})` : primary;
};
