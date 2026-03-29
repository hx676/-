import type { ComponentType } from 'react';
import type { ApiConfig } from '../../../stores/apiConfigStore';

type ProviderComponent = ComponentType<{
  api: ApiConfig;
  theme: string;
  [key: string]: unknown;
}>;

type ProviderModule = {
  match?: (api: ApiConfig) => boolean;
  priority?: number;
  ProviderCard?: ProviderComponent;
  default?: ProviderComponent;
};

const modules = import.meta.glob<ProviderModule>('./*.tsx', { eager: true });

const providers = Object.values(modules)
  .map((mod) => ({
    match: mod.match || (() => false),
    priority: typeof mod.priority === 'number' ? mod.priority : 100,
    Component: mod.ProviderCard || mod.default,
  }))
  .filter((entry) => typeof entry.Component === 'function')
  .sort((a, b) => a.priority - b.priority);

export const getProviderComponent = (api: ApiConfig) => {
  const matched = providers.find((entry) => entry.match(api));
  return matched ? matched.Component : null;
};
