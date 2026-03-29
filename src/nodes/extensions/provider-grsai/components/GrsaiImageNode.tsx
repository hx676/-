import { Image, Loader2, Sparkles, SquareArrowOutUpRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { GraphNode, GraphNodeByType } from '../../../../domains/types/graphTypes';
import type { GrsaiImageSettings } from '../../../types';
import { useProviderStore } from '../../../../stores/providerStore';
import {
  createGrsaiImageJob,
  extractGrsaiError,
  extractGrsaiProgress,
  extractGrsaiRequestId,
  extractGrsaiStatus,
  extractGrsaiUrls,
  pollGrsaiImageJob,
} from '../../../../services/ai/grsaiClient';

type Updater<T> = T | ((prev: T) => T);
type NodeAction = (...args: unknown[]) => void;

type GrsaiImageNodeProps = {
  node: GraphNodeByType<'grsai-image'>;
  theme: string;
  connectedImages: string[];
  connectedTexts: string[];
  updateNodeSettings: (nodeId: string, updates: Partial<GrsaiImageSettings>) => void;
  setNodes: (updater: Updater<GraphNode[]>) => void;
  setLightboxItem: NodeAction;
  setLightboxOpen: (value: boolean) => void;
  addNode: NodeAction;
};

const DEFAULT_GATEWAY_ROUTE = '/api/tasks/image';

const MODEL_OPTIONS = [
  'nano-banana-2',
  'nano-banana-2-cl',
  'nano-banana-2-4k-cl',
  'nano-banana-fast',
  'nano-banana',
  'nano-banana-pro',
  'nano-banana-pro-vt',
  'nano-banana-pro-cl',
  'nano-banana-pro-vip',
  'nano-banana-pro-4k-vip',
] as const;

const RATIO_OPTIONS = [
  'auto',
  '1:1',
  '16:9',
  '9:16',
  '4:3',
  '3:4',
  '3:2',
  '2:3',
  '5:4',
  '4:5',
  '21:9',
  '1:4',
  '4:1',
  '1:8',
  '8:1',
] as const;

const SIZE_OPTIONS = ['1K', '2K', '4K'] as const;

const trimText = (value: string | undefined) => (typeof value === 'string' ? value.trim() : '');

export const GrsaiImageNode = ({
  node,
  theme,
  connectedImages,
  connectedTexts,
  updateNodeSettings,
  setNodes,
  setLightboxItem,
  setLightboxOpen,
  addNode,
}: GrsaiImageNodeProps) => {
  const providers = useProviderStore((state) => state.providers);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const matchedProvider = useMemo(() => {
    return (
      providers.find((provider) => provider.id === 'grsai') ||
      providers.find((provider) => trimText(provider.baseUrl).includes('grsai.dakka.com.cn')) ||
      providers.find((provider) => trimText(provider.name).toLowerCase().includes('grsai'))
    );
  }, [providers]);

  const useProviderConfig = node.settings?.useProviderConfig !== false;
  const providerBaseUrl = trimText(matchedProvider?.baseUrl) || DEFAULT_GATEWAY_ROUTE;
  const manualBaseUrl = trimText(node.settings?.baseUrl);
  const effectiveBaseUrl = useProviderConfig
    ? providerBaseUrl || manualBaseUrl
    : manualBaseUrl || providerBaseUrl;
  const resolvedPrompt =
    connectedTexts.length > 0
      ? connectedTexts.filter(Boolean).join('\n\n')
      : node.settings?.prompt || '';
  const hasConnectedPrompt = connectedTexts.length > 0;
  const generatedImages = Array.isArray(node.settings?.imageUrls)
    ? node.settings.imageUrls.filter(Boolean)
    : node.settings?.imageUrl
      ? [node.settings.imageUrl]
      : [];
  const selectedIndex =
    typeof node.settings?.selectedImageIndex === 'number' ? node.settings.selectedImageIndex : 0;

  const updateNodePreview = (urls: string[]) => {
    const primaryUrl = urls[0] || '';
    setNodes((prev) =>
      prev.map((item) =>
        item.id === node.id
          ? {
              ...item,
              content: primaryUrl || item.content,
              previewMjImages: urls,
              previewType: 'image',
            }
          : item,
      ),
    );
  };

  const handleGenerate = async () => {
    const prompt = trimText(resolvedPrompt);
    if (!prompt) {
      updateNodeSettings(node.id, { error: '请输入提示词，或先接入文字节点。' });
      return;
    }
    if (!effectiveBaseUrl) {
      updateNodeSettings(node.id, { error: '未找到 GRSAI Base URL。' });
      setAdvancedOpen(true);
      return;
    }

    updateNodeSettings(node.id, {
      isGenerating: true,
      progress: 2,
      error: null,
      status: 'creating',
      imageUrls: [],
      imageUrl: '',
      selectedImageIndex: 0,
    });

    try {
      const created = await createGrsaiImageJob(effectiveBaseUrl, '', {
        model: node.settings?.model || 'nano-banana-2',
        prompt,
        aspectRatio: node.settings?.ratio || 'auto',
        imageSize: node.settings?.imageSize || '1K',
        urls: connectedImages,
        webHook: '-1',
        shutProgress: false,
      });

      const requestId = extractGrsaiRequestId(created);
      if (!requestId) {
        throw new Error('GRSAI 创建任务后没有返回 request id');
      }

      updateNodeSettings(node.id, {
        requestId,
        progress: 8,
        status: extractGrsaiStatus(created) || 'queued',
      });

      const result = await pollGrsaiImageJob(effectiveBaseUrl, '', requestId, {
        onProgress: (payload) => {
          updateNodeSettings(node.id, {
            progress: Math.max(8, extractGrsaiProgress(payload)),
            status: extractGrsaiStatus(payload) || 'running',
          });
        },
      });

      const urls = extractGrsaiUrls(result);
      if (urls.length === 0) {
        throw new Error('GRSAI 任务成功，但没有返回图片 URL');
      }

      updateNodeSettings(node.id, {
        requestId,
        imageUrls: urls,
        imageUrl: urls[0],
        selectedImageIndex: 0,
        progress: 100,
        isGenerating: false,
        error: null,
        lastGenerated: Date.now(),
        status: 'succeeded',
      });
      updateNodePreview(urls);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : typeof error === 'string'
            ? error
            : 'GRSAI 出图失败';
      updateNodeSettings(node.id, {
        isGenerating: false,
        status: 'failed',
        error: message || extractGrsaiError(null),
      });
    }
  };

  return (
    <div
      className={`relative flex h-full w-full flex-col overflow-hidden pointer-events-auto ${
        theme === 'dark' ? 'bg-zinc-900/80' : 'bg-zinc-50'
      }`}
    >
      <div
        className={`flex items-center justify-between border-b px-3 py-2 text-xs font-semibold ${
          theme === 'dark' ? 'border-zinc-800 text-zinc-200' : 'border-zinc-200 text-zinc-800'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <Sparkles size={13} className="text-emerald-500" />
          <span>GRSAI 出图</span>
        </div>
        <span className="text-[10px] text-zinc-500">
          {useProviderConfig && matchedProvider ? '接口配置' : '节点直连'}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[10px] text-zinc-500">模型</label>
            <select
              value={node.settings?.model || 'nano-banana-2'}
              onChange={(e) => updateNodeSettings(node.id, { model: e.target.value })}
              className={`w-full rounded border px-2 py-1 text-xs ${
                theme === 'dark'
                  ? 'border-zinc-700 bg-zinc-800 text-zinc-200'
                  : 'border-zinc-300 bg-white text-zinc-800'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            >
              {MODEL_OPTIONS.map((model) => (
                <option key={model} value={model}>
                  {model}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[10px] text-zinc-500">比例</label>
            <select
              value={node.settings?.ratio || 'auto'}
              onChange={(e) => updateNodeSettings(node.id, { ratio: e.target.value })}
              className={`w-full rounded border px-2 py-1 text-xs ${
                theme === 'dark'
                  ? 'border-zinc-700 bg-zinc-800 text-zinc-200'
                  : 'border-zinc-300 bg-white text-zinc-800'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            >
              {RATIO_OPTIONS.map((ratio) => (
                <option key={ratio} value={ratio}>
                  {ratio}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[10px] text-zinc-500">尺寸</label>
            <select
              value={node.settings?.imageSize || '1K'}
              onChange={(e) => updateNodeSettings(node.id, { imageSize: e.target.value })}
              className={`w-full rounded border px-2 py-1 text-xs ${
                theme === 'dark'
                  ? 'border-zinc-700 bg-zinc-800 text-zinc-200'
                  : 'border-zinc-300 bg-white text-zinc-800'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            >
              {SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>
          <div
            className={`rounded border px-2 py-1.5 text-[10px] ${
              theme === 'dark'
                ? 'border-zinc-800 bg-zinc-950 text-zinc-400'
                : 'border-zinc-200 bg-white text-zinc-600'
            }`}
          >
            <div>参考图: {connectedImages.length}</div>
            <div>状态: {node.settings?.status || 'idle'}</div>
          </div>
        </div>

        {hasConnectedPrompt ? (
          <div
            className={`rounded border px-3 py-2 ${
              theme === 'dark'
                ? 'border-emerald-900 bg-emerald-950/40 text-zinc-200'
                : 'border-emerald-200 bg-emerald-50 text-zinc-800'
            }`}
          >
            <div className="mb-1 text-[10px] font-medium text-emerald-600">上游提示词</div>
            <pre className="max-h-24 overflow-y-auto whitespace-pre-wrap break-words text-xs font-sans">
              {resolvedPrompt}
            </pre>
          </div>
        ) : (
          <div>
            <label className="mb-1 block text-[10px] text-zinc-500">提示词</label>
            <textarea
              value={node.settings?.prompt || ''}
              onChange={(e) => updateNodeSettings(node.id, { prompt: e.target.value })}
              placeholder="输入提示词，或从文字节点接入"
              className={`h-24 w-full resize-none rounded border px-2 py-2 text-sm outline-none ${
                theme === 'dark'
                  ? 'border-zinc-700 bg-zinc-800 text-zinc-200 placeholder:text-zinc-500'
                  : 'border-zinc-300 bg-white text-zinc-800 placeholder:text-zinc-400'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            />
          </div>
        )}

        <div
          className={`rounded border px-3 py-2 text-[11px] ${
            theme === 'dark'
              ? 'border-zinc-800 bg-zinc-950 text-zinc-400'
              : 'border-zinc-200 bg-white text-zinc-600'
          }`}
        >
          <div>Base URL: {effectiveBaseUrl || '未配置'}</div>
          <div>Credential: 由后端统一保管</div>
        </div>

        <button
          type="button"
          className={`inline-flex items-center gap-1 self-start text-[11px] ${
            theme === 'dark'
              ? 'text-zinc-400 hover:text-zinc-200'
              : 'text-zinc-500 hover:text-zinc-700'
          }`}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => setAdvancedOpen((prev) => !prev)}
        >
          <SquareArrowOutUpRight size={12} />
          {advancedOpen ? '收起高级设置' : '展开高级设置'}
        </button>

        {advancedOpen ? (
          <div
            className={`space-y-2 rounded border p-3 ${
              theme === 'dark' ? 'border-zinc-800 bg-zinc-950' : 'border-zinc-200 bg-white'
            }`}
          >
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={useProviderConfig}
                onChange={(e) =>
                  updateNodeSettings(node.id, { useProviderConfig: e.target.checked })
                }
                onMouseDown={(e) => e.stopPropagation()}
              />
              <span>优先使用接口配置里的 grsai</span>
            </label>
            <div>
              <label className="mb-1 block text-[10px] text-zinc-500">手动 Base URL</label>
              <input
                value={node.settings?.baseUrl || ''}
                onChange={(e) => updateNodeSettings(node.id, { baseUrl: e.target.value })}
                placeholder={DEFAULT_GATEWAY_ROUTE}
                className={`w-full rounded border px-2 py-1 text-xs ${
                  theme === 'dark'
                    ? 'border-zinc-700 bg-zinc-800 text-zinc-200'
                    : 'border-zinc-300 bg-white text-zinc-800'
                }`}
                onMouseDown={(e) => e.stopPropagation()}
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-zinc-500">手动 API Key</label>
              <input
                type="password"
                value={node.settings?.apiKey || ''}
                onChange={(e) => updateNodeSettings(node.id, { apiKey: e.target.value })}
                placeholder="未找到接口配置时可在这里填"
                className={`w-full rounded border px-2 py-1 text-xs ${
                  theme === 'dark'
                    ? 'border-zinc-700 bg-zinc-800 text-zinc-200'
                    : 'border-zinc-300 bg-white text-zinc-800'
                }`}
                onMouseDown={(e) => e.stopPropagation()}
              />
            </div>
          </div>
        ) : null}

        {node.settings?.isGenerating ? (
          <div>
            <div className="mb-1 flex items-center gap-1 text-[10px] text-zinc-500">
              <Loader2 size={11} className="animate-spin" />
              <span>GRSAI 正在出图</span>
            </div>
            <div
              className={`h-1.5 overflow-hidden rounded-full ${theme === 'dark' ? 'bg-zinc-800' : 'bg-zinc-200'}`}
            >
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${Math.max(2, Math.min(node.settings?.progress || 0, 100))}%` }}
              />
            </div>
          </div>
        ) : null}

        {node.settings?.error ? (
          <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
            {node.settings.error}
          </div>
        ) : null}

        <div className="space-y-2">
          <div className="text-[10px] text-zinc-500">输出结果</div>
          {generatedImages.length > 0 ? (
            <div className="grid grid-cols-2 gap-2">
              {generatedImages.map((url, index) => {
                const isSelected = selectedIndex === index;
                return (
                  <button
                    key={`${url}-${index}`}
                    type="button"
                    className={`relative aspect-square overflow-hidden rounded border ${
                      isSelected ? 'border-emerald-500 ring-1 ring-emerald-500' : 'border-zinc-300'
                    }`}
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={() =>
                      updateNodeSettings(node.id, {
                        selectedImageIndex: index,
                        imageUrl: url,
                      })
                    }
                    onDoubleClick={() => {
                      setLightboxItem({
                        id: `grsai-image-${node.id}-${index}`,
                        url,
                        type: 'image',
                        mjImages: generatedImages,
                        selectedMjImageIndex: index,
                      });
                      setLightboxOpen(true);
                    }}
                  >
                    <img
                      src={url}
                      alt={`GRSAI ${index + 1}`}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute left-1 top-1 rounded bg-black/60 px-1 py-0.5 text-[10px] text-white">
                      {index + 1}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div
              className={`flex aspect-video items-center justify-center rounded border-2 border-dashed text-xs ${
                theme === 'dark' ? 'border-zinc-700 text-zinc-500' : 'border-zinc-300 text-zinc-500'
              }`}
            >
              <div className="flex flex-col items-center gap-1">
                <Image size={16} />
                <span>生成后图片会显示在这里</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="border-t px-3 py-2">
        <div className="flex gap-2">
          <button
            type="button"
            className={`flex-1 rounded px-3 py-2 text-xs font-medium text-white ${
              node.settings?.isGenerating
                ? 'cursor-not-allowed bg-zinc-400'
                : 'bg-emerald-500 hover:bg-emerald-600'
            }`}
            disabled={Boolean(node.settings?.isGenerating)}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={handleGenerate}
          >
            {node.settings?.isGenerating ? '出图中...' : 'GRSAI 出图'}
          </button>
          {generatedImages[0] ? (
            <button
              type="button"
              className={`rounded border px-3 py-2 text-xs ${
                theme === 'dark'
                  ? 'border-zinc-700 text-zinc-200 hover:bg-zinc-800'
                  : 'border-zinc-300 text-zinc-700 hover:bg-zinc-100'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={() => {
                const worldX = (node.x || 0) + (node.width || 360) + 80;
                const worldY = (node.y || 0) + (node.height || 420) / 2;
                addNode(
                  'input-image',
                  worldX,
                  worldY,
                  null,
                  generatedImages[selectedIndex] || generatedImages[0],
                );
              }}
            >
              发到画布
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};
