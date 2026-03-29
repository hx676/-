import { KeyRound, Link2, Settings2 } from 'lucide-react';
import type { GraphNodeByType } from '../../../../domains/types/graphTypes';
import type { GrsaiChatSettings } from '../../../types';

type GrsaiChatNodeProps = {
  node: GraphNodeByType<'grsai-chat'>;
  theme: string;
  updateNodeSettings: (nodeId: string, updates: Partial<GrsaiChatSettings>) => void;
};

const DEFAULT_MODEL = 'gemini-3.1-pro';

export const GrsaiChatNode = ({ node, theme, updateNodeSettings }: GrsaiChatNodeProps) => {
  return (
    <div
      className={`relative flex h-full w-full flex-col pointer-events-auto ${
        theme === 'dark' ? 'bg-zinc-900/80' : 'bg-zinc-100'
      }`}
    >
      <div
        className={`flex items-center justify-between border-b px-3 py-2 text-xs font-semibold ${
          theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <Link2 size={12} className="text-sky-500" />
          <span>GRSAI 接口</span>
        </div>
        <span className="text-[10px] text-zinc-500">chat</span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
        <div>
          <label className="mb-1 block text-[10px] text-zinc-500">Gateway Route</label>
          <input
            value={node.settings?.baseUrl || '/api/chat/messages'}
            onChange={(e) => updateNodeSettings(node.id, { baseUrl: e.target.value })}
            className={`w-full rounded border px-2 py-1 text-xs ${
              theme === 'dark'
                ? 'border-zinc-700 bg-zinc-800 text-zinc-200'
                : 'border-zinc-300 bg-white text-zinc-800'
            }`}
            onMouseDown={(e) => e.stopPropagation()}
          />
        </div>

        <div>
          <label className="mb-1 block text-[10px] text-zinc-500">Model</label>
          <input
            value={node.settings?.model || DEFAULT_MODEL}
            onChange={(e) => updateNodeSettings(node.id, { model: e.target.value })}
            className={`w-full rounded border px-2 py-1 text-xs ${
              theme === 'dark'
                ? 'border-zinc-700 bg-zinc-800 text-zinc-200'
                : 'border-zinc-300 bg-white text-zinc-800'
            }`}
            onMouseDown={(e) => e.stopPropagation()}
          />
        </div>

        <div>
          <label className="mb-1 block text-[10px] text-zinc-500">Credential</label>
          <div
            className={`w-full rounded border px-2 py-2 text-xs ${
              theme === 'dark'
                ? 'border-zinc-700 bg-zinc-800 text-zinc-500'
                : 'border-zinc-300 bg-white text-zinc-500'
            }`}
          >
            由后端统一保管
          </div>
        </div>

        <div
          className={`rounded border px-3 py-3 text-[11px] ${
            theme === 'dark'
              ? 'border-zinc-800 bg-zinc-950 text-zinc-400'
              : 'border-zinc-200 bg-white text-zinc-600'
          }`}
        >
          <div className="mb-1 flex items-center gap-1.5 font-medium">
            <Settings2 size={12} />
            <span>用途</span>
          </div>
          <div>把这个节点连接到 `剧本节拍` 之类的文字处理节点上。</div>
          <div>下游节点会把这里的配置视为后端网关与模型偏好。</div>
        </div>

        <div
          className={`rounded border px-3 py-3 text-[11px] ${
            theme === 'dark'
              ? 'border-sky-900 bg-sky-950/40 text-sky-100'
              : 'border-sky-200 bg-sky-50 text-sky-700'
          }`}
        >
          <div className="mb-1 flex items-center gap-1.5 font-medium">
            <KeyRound size={12} />
            <span>当前状态</span>
          </div>
          <div>Gateway: {(node.settings?.baseUrl || '/api/chat/messages').trim() || '未配置'}</div>
          <div>Model: {(node.settings?.model || DEFAULT_MODEL).trim() || '未配置'}</div>
          <div>Credential: 由后端统一保管</div>
        </div>
      </div>
    </div>
  );
};
