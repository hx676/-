import type { ApiConfig, ApiStatusEntry } from '../../../stores/apiConfigStore';
import { ProviderCardBase, ProviderFieldRow } from './ProviderCardBase';

export const priority = 1000;

export const match = () => true;

type ProviderCardProps = {
  api: ApiConfig;
  theme: string;
  getStatusColor?: (id: string) => string;
  updateApiConfig: (id: string, updates: Partial<ApiConfig>) => void;
  onDelete?: (id: string) => void;
  onTest?: (id: string) => void;
  apiTesting?: string | null;
  apiStatus?: Record<string, ApiStatusEntry | undefined>;
};

export const ProviderCard = ({
  api,
  theme,
  getStatusColor,
  updateApiConfig,
  onDelete,
  onTest,
  apiTesting,
  apiStatus,
}: ProviderCardProps) => {
  return (
    <ProviderCardBase
      api={api}
      theme={theme}
      getStatusColor={getStatusColor}
      onDelete={onDelete}
      onTest={onTest}
      apiTesting={apiTesting}
      apiStatus={apiStatus}
    >
      <ProviderFieldRow label="Model ID" theme={theme}>
        <input
          type="text"
          value={api.modelName}
          onChange={(e) => updateApiConfig(api.id, { modelName: e.target.value })}
          className={`w-full rounded px-2 py-1 text-xs outline-none focus:border-blue-600/50 border ${
            theme === 'dark'
              ? 'bg-zinc-900 border-zinc-800 text-zinc-300'
              : 'bg-white border-zinc-300 text-zinc-900'
          }`}
          placeholder="model-id"
        />
      </ProviderFieldRow>
      <ProviderFieldRow label="API Key" theme={theme}>
        <input
          type="password"
          value={api.key}
          onChange={(e) => updateApiConfig(api.id, { key: e.target.value })}
          className={`w-full rounded px-2 py-1 text-xs outline-none focus:border-blue-600/50 border ${
            theme === 'dark'
              ? 'bg-zinc-900 border-zinc-800 text-zinc-300'
              : 'bg-white border-zinc-300 text-zinc-900'
          }`}
          placeholder="sk-..."
        />
      </ProviderFieldRow>
      <ProviderFieldRow label="Base URL" theme={theme}>
        <input
          type="text"
          value={api.url}
          onChange={(e) => updateApiConfig(api.id, { url: e.target.value })}
          className={`w-full rounded px-2 py-1 text-xs outline-none focus:border-blue-600/50 border ${
            theme === 'dark'
              ? 'bg-zinc-900 border-zinc-800 text-zinc-300'
              : 'bg-white border-zinc-300 text-zinc-900'
          }`}
          placeholder="https://..."
        />
      </ProviderFieldRow>
    </ProviderCardBase>
  );
};
