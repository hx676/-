import type { ApiConfig, ApiStatusEntry } from '../../../stores/apiConfigStore';
import { ProviderCardBase, ProviderFieldRow } from './ProviderCardBase';

export const priority = 10;

export const match = (api: ApiConfig | null | undefined) => {
  if (!api) return false;
  const provider = api.provider || '';
  return api.id?.includes('jimeng') || provider.includes('Jimeng');
};

type ProviderCardProps = {
  api: ApiConfig;
  theme: string;
  getStatusColor?: (id: string) => string;
  updateApiConfig: (id: string, updates: Partial<ApiConfig>) => void;
  setApiConfigs?: (updater: ((prev: ApiConfig[]) => ApiConfig[]) | ApiConfig[]) => void;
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
  setApiConfigs,
  onDelete,
  onTest,
  apiTesting,
  apiStatus,
}: ProviderCardProps) => {
  const handleSessionChange = (value: string) => {
    updateApiConfig(api.id, { capabilityKey: value });

    if (value && value.trim().length > 0) {
      const normalized = value.trim();
      const savedSessionId = localStorage.getItem('paicanvas_jimeng_session_id');
      if (!savedSessionId || savedSessionId !== normalized) {
        localStorage.setItem('paicanvas_jimeng_session_id', normalized);
        if (setApiConfigs) {
          setApiConfigs((prev) =>
            prev.map((config) =>
              (config.id.includes('jimeng') || config.provider?.includes('Jimeng')) &&
              config.capabilityKey !== normalized
                ? { ...config, capabilityKey: normalized }
                : config,
            ),
          );
        }
      }
    }
  };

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
      <ProviderFieldRow label="Session ID" theme={theme}>
        <input
          type="password"
          value={String(api.capabilityKey || '')}
          onChange={(e) => handleSessionChange(e.target.value)}
          className={`w-full rounded px-2 py-1 text-xs outline-none focus:border-blue-600/50 border ${
            theme === 'dark'
              ? 'bg-zinc-900 border-zinc-800 text-zinc-300'
              : 'bg-white border-zinc-300 text-zinc-900'
          }`}
          placeholder="粘贴Session ID..."
        />
      </ProviderFieldRow>
      <ProviderFieldRow label="Base URL" theme={theme}>
        <input
          type="text"
          value={String(api.capabilityKey ? '/api/image/jimeng' : '/api/image')}
          onChange={() => undefined}
          className={`w-full rounded px-2 py-1 text-xs outline-none focus:border-blue-600/50 border ${
            theme === 'dark'
              ? 'bg-zinc-900 border-zinc-800 text-zinc-300'
              : 'bg-white border-zinc-300 text-zinc-900'
          }`}
          placeholder="由后端统一提供"
          readOnly
        />
      </ProviderFieldRow>
    </ProviderCardBase>
  );
};
