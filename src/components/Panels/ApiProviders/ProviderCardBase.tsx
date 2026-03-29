import type { ReactNode } from 'react';
import { CheckCircle2, Link as LinkIcon, Loader2, Trash2 } from 'lucide-react';
import type { ApiConfig, ApiStatusEntry } from '../../../stores/apiConfigStore';

type ProviderCardBaseProps = {
  api: ApiConfig;
  theme: string;
  getStatusColor?: (id: string) => string;
  onDelete?: (id: string) => void;
  onTest?: (id: string) => void;
  apiTesting?: string | null;
  apiStatus?: Record<string, ApiStatusEntry | undefined>;
  children?: ReactNode;
};

export const ProviderCardBase = ({
  api,
  theme,
  getStatusColor,
  onDelete,
  onTest,
  apiTesting,
  apiStatus,
  children,
}: ProviderCardBaseProps) => {
  const isTesting = apiTesting === api.id;
  const status = apiStatus?.[api.id];
  const isSuccess = status?.status === 'success';

  return (
    <div
      className={`p-3 rounded-lg border relative group ${
        theme === 'dark' ? 'bg-[#18181b] border-zinc-800' : 'bg-zinc-50 border-zinc-200'
      }`}
    >
      {api.isCustom && (
        <button
          onClick={() => onDelete?.(api.id)}
          className={`absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity ${
            theme === 'dark'
              ? 'text-zinc-600 hover:text-red-500'
              : 'text-zinc-400 hover:text-red-500'
          }`}
        >
          <Trash2 size={12} />
        </button>
      )}
      <div className="flex items-center gap-2 mb-3">
        <div className={`w-1.5 h-1.5 rounded-full ${getStatusColor?.(api.id)}`}></div>
        <span className={`text-sm font-bold ${theme === 'dark' ? 'text-white' : 'text-zinc-900'}`}>
          {api.provider}
        </span>
        <span
          className={`text-[9px] font-mono px-1.5 py-0.5 rounded ml-auto border ${
            theme === 'dark'
              ? 'bg-zinc-900 text-zinc-500 border-zinc-800'
              : 'bg-white text-zinc-500 border-zinc-200'
          }`}
        >
          {api.type}
        </span>
      </div>
      <div className="space-y-2 pl-1">{children}</div>
      <div
        className={`mt-3 pt-2 border-t flex justify-end ${theme === 'dark' ? 'border-zinc-800/50' : 'border-zinc-200'}`}
      >
        <button
          onClick={() => onTest?.(api.id)}
          disabled={isTesting}
          className={`flex items-center gap-1.5 px-2 py-1 rounded text-[10px] font-medium transition-all ${
            isSuccess
              ? 'bg-green-500/10 text-green-500'
              : theme === 'dark'
                ? 'bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700'
                : 'bg-zinc-100 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200'
          }`}
        >
          {isTesting ? (
            <>
              <Loader2 size={10} className="animate-spin" /> 测试中...
            </>
          ) : isSuccess ? (
            <>
              <CheckCircle2 size={10} /> 正常
            </>
          ) : (
            <>
              <LinkIcon size={10} /> 测试连接
            </>
          )}
        </button>
      </div>
    </div>
  );
};

type ProviderFieldRowProps = {
  label: string;
  theme: string;
  children?: ReactNode;
};

export const ProviderFieldRow = ({ label, theme, children }: ProviderFieldRowProps) => {
  return (
    <div className="grid grid-cols-4 items-center gap-2">
      <label
        className={`text-[10px] font-medium uppercase tracking-wider text-right ${theme === 'dark' ? 'text-zinc-500' : 'text-zinc-600'}`}
      >
        {label}
      </label>
      <div className="col-span-3">{children}</div>
    </div>
  );
};
