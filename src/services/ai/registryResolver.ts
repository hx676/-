import type { ApiConfig } from '../../stores/apiConfigStore';
import type { ModelConfig, ProviderConfig } from '../../domains/ai/types';
import { buildLegacyApiConfigs } from './legacyMigration';

export const resolveApiConfigs = (
  providers: ProviderConfig[],
  models: ModelConfig[],
  legacyConfigs: ApiConfig[] = [],
): ApiConfig[] => {
  if (!providers.length || !models.length) return legacyConfigs;
  const derived = buildLegacyApiConfigs(providers, models);
  if (!legacyConfigs.length) return derived;
  const merged = new Map<string, ApiConfig>();
  derived.forEach((config) => merged.set(config.id, config));
  legacyConfigs.forEach((config) => {
    if (!merged.has(config.id)) merged.set(config.id, config);
  });
  return Array.from(merged.values());
};

export const resolveApiConfigsMap = (configs: ApiConfig[]) => {
  const map = new Map<string, ApiConfig>();
  configs.forEach((config) => {
    if (config?.id) map.set(config.id, config);
  });
  return map;
};
