import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bolt,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  Eye,
  PenLine,
  Plus,
  RefreshCw,
  ShieldOff,
  Trash2,
  Upload,
} from 'lucide-react';
import { Button } from '../Common/Button';
import { useProviderStore } from '../../stores/providerStore';
import { useModelStore } from '../../stores/modelStore';
import { useModelLibraryStore } from '../../stores/modelLibraryStore';
import { useApiConfigStore } from '../../stores/apiConfigStore';
import type {
  ApiBundle,
  AsyncConfig,
  CustomParam,
  ModelConfig,
  ModelLibraryEntry,
  ProviderConfig,
  RequestTemplate,
} from '../../domains/ai/types';
import { buildRequestFromTemplate } from '../../services/ai/templateRequest';
import { resolveRequestUrl } from '../../services/ai/requestUtils';
import { testBackendProviderConnection } from '../../api/chat';
import {
  getBackendProviderConfig,
  getBackendProviderStatus,
  saveBackendProviderConfig,
} from '../../api/providers';

const API_TYPE_OPTIONS = [
  'openai',
  'openai-responses',
  'anthropic-messages',
  'gemini',
  'modelscope',
  'custom',
];
const MODEL_TYPE_OPTIONS = ['Chat', 'Image', 'Video', 'ChatImage'];

const buildCustomParamsMap = (params: CustomParam[] | undefined) => {
  const map: Record<string, unknown> = {};
  if (!params) return map;
  params.forEach((param) => {
    if (!param?.name) return;
    if (param.values && param.values.length > 0) map[param.name] = param.values[0];
  });
  return map;
};

type PreviewRequest = {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
};

const applyRequestPatch = (base: PreviewRequest, patch?: Record<string, unknown> | null) => {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return base;
  const next: PreviewRequest = { ...base };
  if (patch.url && typeof patch.url === 'string') next.url = patch.url;
  if (patch.method && typeof patch.method === 'string') next.method = patch.method;
  if ('headers' in patch) {
    const patchHeaders = (patch as Record<string, unknown>).headers;
    if (patchHeaders && typeof patchHeaders === 'object' && !Array.isArray(patchHeaders)) {
      next.headers = { ...base.headers, ...(patchHeaders as Record<string, string>) };
    } else if (patchHeaders === null) {
      next.headers = {};
    }
  }
  if ('body' in patch) {
    const patchBody = (patch as Record<string, unknown>).body;
    if (patchBody && typeof patchBody === 'object' && !Array.isArray(patchBody)) {
      const baseBody =
        base.body && typeof base.body === 'object' && !Array.isArray(base.body)
          ? (base.body as Record<string, unknown>)
          : {};
      next.body = { ...baseBody, ...(patchBody as Record<string, unknown>) };
    } else {
      next.body = patchBody;
    }
  }
  return next;
};

type ApiSettingsPanelProps = {
  theme: string;
  jimengUseLocalFile: boolean;
  setJimengUseLocalFile: (value: boolean) => void;
  onClose: () => void;
};

type JsonEditorState = {
  value: string;
  error: string | null;
};

const createJsonState = (value: unknown, fallback: unknown = {}): JsonEditorState => ({
  value: JSON.stringify(value ?? fallback, null, 2),
  error: null,
});

const parseJson = <T,>(state: JsonEditorState): { data: T | null; error?: string } => {
  try {
    return { data: JSON.parse(state.value) as T };
  } catch (error) {
    return { data: null, error: 'JSON 格式无效' };
  }
};

const ensureArray = <T,>(value: T[] | unknown, fallback: T[] = []) =>
  Array.isArray(value) ? value : fallback;

const buildDefaultTemplate = (type: string): RequestTemplate => {
  if (type === 'Video') {
    return {
      enabled: true,
      endpoint: '/v1/video/generations',
      method: 'POST',
      bodyType: 'json',
      headers: { 'Content-Type': 'application/json' },
      body: {
        model: '{{modelName}}',
        prompt: '{{prompt}}',
        duration: '{{duration:number}}',
        ratio: '{{ratio}}',
      },
    };
  }
  if (type === 'Image') {
    return {
      enabled: true,
      endpoint: '/v1/images/generations',
      method: 'POST',
      bodyType: 'json',
      headers: { 'Content-Type': 'application/json' },
      body: {
        model: '{{modelName}}',
        prompt: '{{prompt}}',
        size: '{{size}}',
      },
    };
  }
  return {
    enabled: true,
    endpoint: '/v1/chat/completions',
    method: 'POST',
    bodyType: 'json',
    headers: { 'Content-Type': 'application/json' },
    body: {
      model: '{{modelName}}',
      messages: [{ role: 'user', content: '{{prompt}}' }],
      stream: false,
    },
  };
};

const buildDefaultAsyncConfig = (): AsyncConfig => ({
  enabled: true,
  requestIdPaths: ['requestId', 'request_id', 'taskId'],
  pollIntervalMs: 1500,
  maxAttempts: 200,
  statusRequest: {
    enabled: true,
    endpoint: '/v1/tasks/status',
    method: 'GET',
    bodyType: 'json',
    headers: { 'Content-Type': 'application/json' },
    query: { requestId: '{{requestId}}' },
  },
  statusPath: 'data.status',
  successValues: ['Success', 'Succeeded', 'FINISHED'],
  failureValues: ['Failed', 'Error', 'Canceled'],
  outputsRequest: {
    enabled: true,
    endpoint: '/v1/tasks/outputs',
    method: 'GET',
    bodyType: 'json',
    headers: { 'Content-Type': 'application/json' },
    query: { requestId: '{{requestId}}' },
  },
  outputsPath: 'data.outputs',
  outputsUrlField: 'url',
  errorPath: 'message',
});

const validateProvider = (provider: ProviderConfig) => {
  const missing: string[] = [];
  if (!provider.id || provider.id.trim() === '') missing.push('id');
  if (!provider.name || provider.name.trim() === '') missing.push('name');
  if (!provider.baseUrl || provider.baseUrl.trim() === '') missing.push('baseUrl');
  if (!provider.apiType || provider.apiType.trim() === '') missing.push('apiType');
  return missing;
};

const validateModel = (model: ModelConfig) => {
  const missing: string[] = [];
  if (!model.id || model.id.trim() === '') missing.push('id');
  if (!model.providerId || model.providerId.trim() === '') missing.push('providerId');
  if (!model.type || model.type.trim() === '') missing.push('type');
  if (!model.modelName || model.modelName.trim() === '') missing.push('modelName');
  return missing;
};

export const ApiSettingsPanel = ({
  theme,
  jimengUseLocalFile,
  setJimengUseLocalFile,
}: ApiSettingsPanelProps) => {
  const providers = useProviderStore((s) => s.providers);
  const setProviders = useProviderStore((s) => s.setProviders);
  const upsertProvider = useProviderStore((s) => s.upsertProvider);
  const removeProvider = useProviderStore((s) => s.removeProvider);

  const models = useModelStore((s) => s.models);
  const setModels = useModelStore((s) => s.setModels);
  const upsertModel = useModelStore((s) => s.upsertModel);
  const removeModel = useModelStore((s) => s.removeModel);

  const modelLibrary = useModelLibraryStore((s) => s.entries);
  const setModelLibrary = useModelLibraryStore((s) => s.setEntries);
  const upsertModelLibraryEntry = useModelLibraryStore((s) => s.upsertEntry);
  const removeModelLibraryEntry = useModelLibraryStore((s) => s.removeEntry);

  const apiStatus = useApiConfigStore((s) => s.apiStatus);
  const setApiStatus = useApiConfigStore((s) => s.setApiStatus);
  const apiTesting = useApiConfigStore((s) => s.apiTesting);
  const setApiTesting = useApiConfigStore((s) => s.setApiTesting);

  const [activeTab, setActiveTab] = useState<'config' | 'library'>('config');
  const [expandedProviders, setExpandedProviders] = useState<Set<string>>(new Set());
  const [modelIdEdits, setModelIdEdits] = useState<Record<string, string>>({});

  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [providerErrors, setProviderErrors] = useState<Record<string, string>>({});
  const [libraryImportError, setLibraryImportError] = useState<string | null>(null);
  const apiBundleFileRef = useRef<HTMLInputElement | null>(null);
  const libraryFileRef = useRef<HTMLInputElement | null>(null);

  const [selectedLibraryId, setSelectedLibraryId] = useState<string>('');
  const [libraryDetailsOpen, setLibraryDetailsOpen] = useState(false);
  const [baseSettingsOpen, setBaseSettingsOpen] = useState(false);
  const [templateSectionOpenIds, setTemplateSectionOpenIds] = useState<Set<string>>(new Set());
  const [asyncSectionOpenIds, setAsyncSectionOpenIds] = useState<Set<string>>(new Set());
  const [asyncPreviewOpenIds, setAsyncPreviewOpenIds] = useState<Set<string>>(new Set());
  const [previewEditOpenIds, setPreviewEditOpenIds] = useState<Set<string>>(new Set());
  const [requestEditOpenIds, setRequestEditOpenIds] = useState<Set<string>>(new Set());

  const [templateDraft, setTemplateDraft] = useState<RequestTemplate | null>(null);
  const [templateHeadersEditor, setTemplateHeadersEditor] = useState<JsonEditorState>(
    createJsonState({}, {}),
  );
  const [templateBodyEditor, setTemplateBodyEditor] = useState<JsonEditorState>(
    createJsonState({}, {}),
  );
  const [templateQueryEditor, setTemplateQueryEditor] = useState<JsonEditorState>(
    createJsonState({}, {}),
  );
  const [templateFilesEditor, setTemplateFilesEditor] = useState<JsonEditorState>(
    createJsonState({}, {}),
  );

  const [templateEditor, setTemplateEditor] = useState<JsonEditorState>(createJsonState({}, {}));
  const [customParamsEditor, setCustomParamsEditor] = useState<JsonEditorState>(
    createJsonState([], []),
  );
  const [asyncEditor, setAsyncEditor] = useState<JsonEditorState>(
    createJsonState({ enabled: false }, { enabled: false }),
  );
  const [previewOverrideEditor, setPreviewOverrideEditor] = useState<JsonEditorState>(
    createJsonState({}, {}),
  );
  const [requestOverrideEditor, setRequestOverrideEditor] = useState<JsonEditorState>(
    createJsonState({}, {}),
  );

  const [previewProviderId, setPreviewProviderId] = useState<string>('');
  const [previewInputs, setPreviewInputs] = useState({
    prompt: 'A cinematic portrait',
    ratio: '1:1',
    size: '1024x1024',
    resolution: 'Auto',
    duration: '5',
    seed: '123',
    imageUrl1: '',
  });
  const [previewResult, setPreviewResult] = useState<string>('');
  const [previewPython, setPreviewPython] = useState<string>('');
  const [finalPreviewResult, setFinalPreviewResult] = useState<string>('');
  const [previewError, setPreviewError] = useState<string | null>(null);

  const isDark = theme === 'dark';
  const isSolarized = theme === 'solarized';

  const panelClass = isDark
    ? 'bg-zinc-900 border-zinc-800 shadow-[0_14px_36px_rgba(0,0,0,0.22)]'
    : isSolarized
      ? 'bg-[#fdf6e3] border-[#eee8d5]'
      : 'bg-white border-zinc-200 shadow-[0_10px_30px_rgba(15,23,42,0.08)]';
  const subtleClass = isDark
    ? 'bg-zinc-950/60 border-zinc-800 shadow-inner'
    : isSolarized
      ? 'bg-[#fdf6e3] border-[#eee8d5]'
      : 'bg-zinc-50 border-zinc-200 shadow-sm';
  const inputClass = `w-full rounded-md px-3 py-2 text-xs border outline-none transition-colors ${
    isDark
      ? 'bg-zinc-900 border-zinc-700 text-zinc-200 focus:border-blue-500'
      : isSolarized
        ? 'bg-[#fdf6e3] border-[#eee8d5] text-zinc-800'
        : 'bg-white border-zinc-300 text-zinc-900 focus:border-blue-500 focus:shadow-[0_0_0_3px_rgba(59,130,246,0.12)]'
  }`;
  const labelClass = `text-[10px] font-medium uppercase tracking-wider ${
    isDark ? 'text-zinc-500' : 'text-zinc-600'
  }`;
  const hintClass = `text-[10px] mt-1 leading-4 ${isDark ? 'text-zinc-500' : 'text-zinc-500'}`;
  const tabClass = (tab: 'config' | 'library') =>
    `h-8 text-xs px-4 rounded-full ${
      activeTab === tab
        ? 'bg-blue-600 text-white border-blue-600 shadow-[0_8px_20px_rgba(37,99,235,0.25)]'
        : isDark
          ? 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700 border-zinc-700'
          : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 border-zinc-300'
    }`;

  const modelsByProvider = useMemo(() => {
    const map = new Map<string, ModelConfig[]>();
    models.forEach((model) => {
      if (!map.has(model.providerId)) map.set(model.providerId, []);
      map.get(model.providerId)?.push(model);
    });
    return map;
  }, [models]);

  const selectedLibrary = useMemo(
    () => modelLibrary.find((entry) => entry.id === selectedLibraryId) || null,
    [modelLibrary, selectedLibraryId],
  );

  useEffect(() => {
    if (modelLibrary.length === 0) {
      if (selectedLibraryId) setSelectedLibraryId('');
      return;
    }
    if (!selectedLibraryId || !modelLibrary.some((entry) => entry.id === selectedLibraryId)) {
      setSelectedLibraryId(modelLibrary[0].id);
      setLibraryDetailsOpen(false);
    }
  }, [modelLibrary, selectedLibraryId]);

  useEffect(() => {
    if (!selectedLibrary) return;
    setTemplateDraft(selectedLibrary.requestTemplate);
    setTemplateEditor(createJsonState(selectedLibrary.requestTemplate, {}));
    setTemplateHeadersEditor(createJsonState(selectedLibrary.requestTemplate.headers ?? {}, {}));
    setTemplateBodyEditor(createJsonState(selectedLibrary.requestTemplate.body ?? {}, {}));
    setTemplateQueryEditor(createJsonState(selectedLibrary.requestTemplate.query ?? {}, {}));
    setTemplateFilesEditor(createJsonState(selectedLibrary.requestTemplate.files ?? {}, {}));
    setCustomParamsEditor(createJsonState(selectedLibrary.customParams ?? [], []));
    setAsyncEditor(
      createJsonState(selectedLibrary.asyncConfig ?? { enabled: false }, { enabled: false }),
    );
    setPreviewOverrideEditor(createJsonState(selectedLibrary.previewOverridePatch ?? {}, {}));
    setRequestOverrideEditor(createJsonState(selectedLibrary.requestOverridePatch ?? {}, {}));
    setPreviewResult('');
    setFinalPreviewResult('');
    setPreviewPython('');
    setPreviewError(null);
  }, [selectedLibraryId, selectedLibrary]);

  useEffect(() => {
    if (!previewProviderId && providers.length > 0) {
      setPreviewProviderId(providers[0].id);
    }
  }, [providers, previewProviderId]);

  useEffect(() => {
    let cancelled = false;
    const syncProviders = async () => {
      try {
        const [configResp, statusResp] = await Promise.all([
          getBackendProviderConfig(),
          getBackendProviderStatus(),
        ]);
        const backendProviders = configResp.providers || statusResp.providers || [];
        if (cancelled || backendProviders.length === 0) return;
        setProviders((prev) =>
          prev.map((provider) => {
            const backendProvider = backendProviders.find((item) => item.id === provider.id);
            if (!backendProvider) return provider;
            return {
              ...provider,
              name: backendProvider.name || provider.name,
              baseUrl: backendProvider.baseUrl ?? provider.baseUrl,
              apiType: (backendProvider.apiType as typeof provider.apiType) || provider.apiType,
              enabled: backendProvider.enabled ?? provider.enabled,
            };
          }),
        );
      } catch {}
    };
    syncProviders();
    return () => {
      cancelled = true;
    };
  }, [setProviders]);

  useEffect(() => {
    if (!selectedLibrary) return;
    handlePreviewTemplate();
  }, [selectedLibrary, templateDraft, previewProviderId, previewInputs, providers]);

  const toggleProvider = (id: string) => {
    setExpandedProviders((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const getProviderStatusClass = (provider: ProviderConfig) => {
    const status = apiStatus[provider.id]?.status;
    if (apiTesting === provider.id) return 'bg-amber-400 animate-pulse';
    if (status === 'success') return 'bg-green-500 shadow-[0_0_6px_rgba(34,197,94,0.7)]';
    if (status === 'error' || status === 'failed') return 'bg-red-500';
    return provider.enabled ? 'bg-zinc-400' : 'bg-zinc-700';
  };

  const getProviderWarnings = (provider: ProviderConfig, providerModels: ModelConfig[]) => {
    const warnings: string[] = [];
    const baseUrl = (provider.baseUrl || '').trim().replace(/\/+$/, '');

    if (!baseUrl) return warnings;

    if (!/^https?:\/\//i.test(baseUrl)) {
      warnings.push('Base URL 需要以 http:// 或 https:// 开头。');
    }

    if (/\/v\d+$/i.test(baseUrl) || baseUrl.includes('/v1/')) {
      warnings.push('Base URL 不建议包含 /v1（否则可能拼成 /v1/v1/...）。');
    }

    const usesSora = providerModels.some((m) =>
      String(m.id || m.modelName || '')
        .toLowerCase()
        .includes('sora'),
    );
    if (usesSora && !baseUrl) {
      warnings.push('Sora：建议通过后端统一网关提供能力，而不是前端直接配置默认地址。');
    }

    return warnings;
  };

  const handleAddProvider = () => {
    const id = `provider-${Date.now()}`;
    upsertProvider({
      id,
      name: 'New Provider',
      baseUrl: '',
      apiType: 'openai',
      enabled: true,
    });
    setExpandedProviders((prev) => new Set(prev).add(id));
  };

  const handleAddModel = (providerId: string) => {
    const id = `model-${Date.now()}`;
    upsertModel({
      id,
      providerId,
      type: 'Chat',
      modelName: id,
      displayName: 'New Model',
      enabled: true,
    });
  };

  const handleImportProviderModels = (providerId: string) => {
    if (modelLibrary.length === 0) {
      alert('模型库为空，无法导入');
      return;
    }
    const existingNames = new Set(
      models.filter((model) => model.providerId === providerId).map((model) => model.modelName),
    );
    const usedIds = new Set(models.map((model) => model.id));
    const timestamp = Date.now();
    const additions: ModelConfig[] = [];
    modelLibrary.forEach((entry, index) => {
      if (existingNames.has(entry.modelName)) return;
      let id = entry.id || `model-${timestamp}-${index}`;
      if (usedIds.has(id)) id = `${id}-${timestamp}-${index}`;
      usedIds.add(id);
      additions.push({
        id,
        providerId,
        type: entry.type,
        modelName: entry.modelName,
        displayName: entry.displayName || entry.modelName || entry.id,
        enabled: true,
        libraryId: entry.id,
      });
    });
    if (additions.length === 0) {
      alert('没有可导入的新模型');
      return;
    }
    setModels((prev) => [...prev, ...additions]);
    alert(`已导入 ${additions.length} 个模型`);
  };

  const updateProviderField = (
    provider: ProviderConfig,
    field: 'name' | 'baseUrl' | 'apiType',
    value: string,
  ) => {
    if (!value.trim()) {
      setProviderErrors((prev) => ({
        ...prev,
        [provider.id]: '必填字段不能为空',
      }));
      return;
    }
    setProviderErrors((prev) => {
      const next = { ...prev };
      delete next[provider.id];
      return next;
    });
    const nextProvider = { ...provider, [field]: value };
    upsertProvider(nextProvider);
    void saveBackendProviderConfig({
      id: nextProvider.id,
      name: nextProvider.name,
      baseUrl: nextProvider.baseUrl,
      apiType: nextProvider.apiType,
      enabled: nextProvider.enabled,
    });
  };

  const handleRenameModelId = (model: ModelConfig) => {
    const draft = (modelIdEdits[model.id] ?? model.id).trim();
    if (!draft || draft === model.id) {
      setModelIdEdits((prev) => {
        const next = { ...prev };
        delete next[model.id];
        return next;
      });
      return;
    }
    if (models.some((m) => m.id === draft)) {
      alert('模型 ID 已存在');
      return;
    }
    setModels((prev) => prev.map((m) => (m.id === model.id ? { ...m, id: draft } : m)));
    setModelIdEdits((prev) => {
      const next = { ...prev };
      delete next[model.id];
      return next;
    });
  };

  const handleAddLibraryEntry = () => {
    const id = `library-${Date.now()}`;
    const entry: ModelLibraryEntry = {
      id,
      modelName: 'new-model',
      displayName: '新模型',
      type: 'Chat',
      requestTemplate: buildDefaultTemplate('Chat'),
      previewOverrideEnabled: false,
      previewOverridePatch: null,
      requestOverrideEnabled: false,
      requestOverridePatch: null,
    };
    upsertModelLibraryEntry(entry);
    setSelectedLibraryId(id);
    setLibraryDetailsOpen(true);
  };

  const handleDuplicateLibraryEntry = (entry: ModelLibraryEntry) => {
    const id = `library-${Date.now()}`;
    const next: ModelLibraryEntry = {
      ...entry,
      id,
      displayName: entry.displayName ? `${entry.displayName} (复制)` : `${entry.id} (复制)`,
    };
    upsertModelLibraryEntry(next);
    setSelectedLibraryId(id);
    setLibraryDetailsOpen(true);
  };

  const handleExportLibraryEntry = (entry: ModelLibraryEntry) => {
    const payload = JSON.stringify(entry, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${entry.id}-model.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportLibraryClick = () => {
    libraryFileRef.current?.click();
  };

  const handleImportLibraryFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      let entries: ModelLibraryEntry[] = [];
      if (Array.isArray(parsed)) entries = parsed as ModelLibraryEntry[];
      else if (
        parsed &&
        typeof parsed === 'object' &&
        'modelLibrary' in (parsed as Record<string, unknown>)
      ) {
        entries = ensureArray<ModelLibraryEntry>(
          (parsed as { modelLibrary?: ModelLibraryEntry[] }).modelLibrary,
          [],
        );
      } else if (parsed && typeof parsed === 'object' && 'requestTemplate' in parsed) {
        entries = [parsed as ModelLibraryEntry];
      }
      if (entries.length === 0) {
        setLibraryImportError('未识别到模型库配置');
        return;
      }
      const invalid = entries.filter((entry) => !entry.id || !entry.modelName || !entry.type);
      if (invalid.length > 0) {
        setLibraryImportError('存在缺少 id / modelName / type 的模型，请修正');
        return;
      }
      setModelLibrary((prev) => {
        const map = new Map(prev.map((item) => [item.id, item]));
        entries.forEach((item) => map.set(item.id, item));
        return Array.from(map.values());
      });
      setLibraryImportError(null);
      setSelectedLibraryId(entries[0].id);
    } catch (error) {
      setLibraryImportError('文件解析失败，请确认是合法 JSON');
    } finally {
      event.target.value = '';
    }
  };

  const handleExportBundle = async () => {
    const bundle: ApiBundle = {
      providers,
      models,
      modelLibrary,
    };
    const payload = JSON.stringify(bundle, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `paicanvas-api-bundle-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyBundle = async () => {
    const bundle: ApiBundle = { providers, models, modelLibrary };
    try {
      await navigator.clipboard.writeText(JSON.stringify(bundle, null, 2));
      alert('API 配置已复制到剪贴板');
    } catch (error) {
      alert('复制失败，请手动导出 JSON');
    }
  };

  const applyImportedBundle = (parsed: Partial<ApiBundle>) => {
    const nextProviders = ensureArray<ProviderConfig>(parsed.providers, []);
    const nextModels = ensureArray<ModelConfig>(parsed.models, []);
    const nextLibrary = ensureArray<ModelLibraryEntry>(parsed.modelLibrary, []);

    if (!nextProviders.length && !nextModels.length && !nextLibrary.length) {
      setImportError('JSON 中缺少 providers/models/modelLibrary');
      return false;
    }

    if (nextProviders.length) {
      const invalidProviders = nextProviders.filter((p) => validateProvider(p).length > 0);
      if (invalidProviders.length > 0) {
        setImportError('存在缺少必填字段的供应商配置，请检查 id/name/baseUrl/apiType');
        return false;
      }
    }

    if (nextModels.length) {
      const providerSource = nextProviders.length > 0 ? nextProviders : providers;
      const providerIds = new Set(providerSource.map((p) => p.id));
      const invalidModels = nextModels.filter(
        (m) => validateModel(m).length > 0 || !providerIds.has(m.providerId),
      );
      if (invalidModels.length > 0) {
        setImportError('存在引用无效 providerId 的模型或缺少必填字段，请先修正');
        return false;
      }
    }

    if (nextProviders.length) setProviders(nextProviders);
    if (nextModels.length) setModels(nextModels);
    if (nextLibrary.length) setModelLibrary(nextLibrary);

    setImportError(null);
    setImportText('');
    return true;
  };

  const handleImportBundle = () => {
    if (!importText.trim()) {
      setImportError('请粘贴 JSON 配置');
      return;
    }
    try {
      const parsed = JSON.parse(importText) as Partial<ApiBundle>;
      if (applyImportedBundle(parsed)) {
        alert('导入成功');
      }
    } catch (error) {
      setImportError('JSON 解析失败，请检查格式');
    }
  };

  const handleImportBundleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<ApiBundle>;
      if (applyImportedBundle(parsed)) {
        alert('导入成功');
      }
    } catch (error) {
      setImportError('文件解析失败，请确认是合法 JSON');
    } finally {
      event.target.value = '';
    }
  };

  const handleOpsAction = (action: '清空黑名单' | '清空暂停' | '重置熔断') => {
    setApiStatus((prev) => {
      if (action === '重置熔断') return {};
      const next = { ...prev };
      Object.entries(next).forEach(([key, value]) => {
        const status = String(value?.status || '').toLowerCase();
        const message = String(value?.message || '');
        if (action === '清空黑名单' && (status.includes('black') || message.includes('黑名单')))
          delete next[key];
        if (action === '清空暂停' && (status.includes('pause') || message.includes('暂停')))
          delete next[key];
      });
      return next;
    });
    alert(`${action} 已执行`);
  };

  const handleTestProvider = async (provider: ProviderConfig) => {
    const startAt = Date.now();
    setApiTesting(provider.id);
    setApiStatus((prev) => ({ ...prev, [provider.id]: { status: 'testing' } }));
    try {
      const response = await testBackendProviderConnection(provider.id);
      const latencyMs = Date.now() - startAt;
      if (response.status === 'success' || response.status === 'ok' || !response.status) {
        setApiStatus((prev) => ({
          ...prev,
          [provider.id]: { status: 'success', latencyMs },
        }));
      } else {
        setApiStatus((prev) => ({
          ...prev,
          [provider.id]: { status: 'error', latencyMs },
        }));
      }
    } catch (error) {
      const latencyMs = Date.now() - startAt;
      setApiStatus((prev) => ({
        ...prev,
        [provider.id]: { status: 'error', latencyMs },
      }));
    }
    setApiTesting(null);
  };

  const updateLibraryEntry = (
    updates: Partial<ModelLibraryEntry>,
    entry?: ModelLibraryEntry | null,
  ) => {
    const target = entry ?? selectedLibrary;
    if (!target) return;
    upsertModelLibraryEntry({ ...target, ...updates });
  };

  const handleSaveTemplate = () => {
    if (!selectedLibrary || !templateDraft) return;

    const parsedHeaders = parseJson<Record<string, string>>(templateHeadersEditor);
    const parsedBody = parseJson<Record<string, unknown>>(templateBodyEditor);
    const parsedQuery = parseJson<Record<string, unknown>>(templateQueryEditor);
    const parsedFiles = parseJson<Record<string, unknown>>(templateFilesEditor);

    if (!parsedHeaders.data) {
      setTemplateHeadersEditor((prev) => ({
        ...prev,
        error: parsedHeaders.error || 'JSON 格式无效',
      }));
      return;
    }
    if (!parsedBody.data) {
      setTemplateBodyEditor((prev) => ({ ...prev, error: parsedBody.error || 'JSON 格式无效' }));
      return;
    }
    if (!parsedQuery.data) {
      setTemplateQueryEditor((prev) => ({ ...prev, error: parsedQuery.error || 'JSON 格式无效' }));
      return;
    }
    if (!parsedFiles.data) {
      setTemplateFilesEditor((prev) => ({ ...prev, error: parsedFiles.error || 'JSON 格式无效' }));
      return;
    }

    const nextTemplate: RequestTemplate = {
      ...templateDraft,
      headers: parsedHeaders.data,
      body: parsedBody.data,
      query: parsedQuery.data,
      files: parsedFiles.data,
    };

    updateLibraryEntry({ requestTemplate: nextTemplate }, selectedLibrary);
    setTemplateDraft(nextTemplate);
    setTemplateEditor(createJsonState(nextTemplate, {}));
    setTemplateHeadersEditor(createJsonState(parsedHeaders.data, {}));
    setTemplateBodyEditor(createJsonState(parsedBody.data, {}));
    setTemplateQueryEditor(createJsonState(parsedQuery.data, {}));
    setTemplateFilesEditor(createJsonState(parsedFiles.data, {}));
  };

  const handleSaveCustomParams = () => {
    const parsed = parseJson<CustomParam[]>(customParamsEditor);
    if (!parsed.data) {
      setCustomParamsEditor((prev) => ({ ...prev, error: parsed.error || 'JSON 格式无效' }));
      return;
    }
    if (!Array.isArray(parsed.data)) {
      setCustomParamsEditor((prev) => ({ ...prev, error: '自定义参数必须是数组' }));
      return;
    }
    updateLibraryEntry({ customParams: parsed.data });
    setCustomParamsEditor(createJsonState(parsed.data, []));
  };

  const handleSaveAsyncConfig = () => {
    const parsed = parseJson<AsyncConfig | null>(asyncEditor);
    if (!parsed.data) {
      setAsyncEditor((prev) => ({ ...prev, error: parsed.error || 'JSON 格式无效' }));
      return;
    }
    if (!parsed.data || typeof parsed.data !== 'object') {
      setAsyncEditor((prev) => ({ ...prev, error: '异步配置必须是对象' }));
      return;
    }
    updateLibraryEntry({ asyncConfig: parsed.data });
    setAsyncEditor(createJsonState(parsed.data));
  };

  const handleSavePreviewOverride = () => {
    const parsed = parseJson<Record<string, unknown>>(previewOverrideEditor);
    if (!parsed.data || typeof parsed.data !== 'object' || Array.isArray(parsed.data)) {
      setPreviewOverrideEditor((prev) => ({ ...prev, error: parsed.error || 'JSON 格式无效' }));
      return;
    }
    updateLibraryEntry({ previewOverridePatch: parsed.data });
    setPreviewOverrideEditor(createJsonState(parsed.data));
  };

  const handleSaveRequestOverride = () => {
    const parsed = parseJson<Record<string, unknown>>(requestOverrideEditor);
    if (!parsed.data || typeof parsed.data !== 'object' || Array.isArray(parsed.data)) {
      setRequestOverrideEditor((prev) => ({ ...prev, error: parsed.error || 'JSON 格式无效' }));
      return;
    }
    updateLibraryEntry({ requestOverridePatch: parsed.data });
    setRequestOverrideEditor(createJsonState(parsed.data));
  };

  const handleToggleTemplateEnabled = (entry: ModelLibraryEntry, enabled: boolean) => {
    const nextTemplate = { ...entry.requestTemplate, enabled };
    updateLibraryEntry({ requestTemplate: nextTemplate }, entry);
    if (selectedLibraryId === entry.id) {
      setTemplateDraft(nextTemplate);
      setTemplateEditor(createJsonState(nextTemplate, {}));
    }
  };

  const handleToggleAsyncEnabled = (entry: ModelLibraryEntry, enabled: boolean) => {
    const base = entry.asyncConfig ?? buildDefaultAsyncConfig();
    const nextConfig = { ...base, enabled };
    updateLibraryEntry({ asyncConfig: nextConfig }, entry);
    if (selectedLibraryId === entry.id) {
      setAsyncEditor(createJsonState(nextConfig, { enabled }));
    }
  };

  const handleAddCustomParam = () => {
    const parsed = parseJson<CustomParam[]>(customParamsEditor);
    const list = Array.isArray(parsed.data) ? parsed.data : [];
    const next = [...list, { name: `param_${list.length + 1}`, values: [''], override: false }];
    setCustomParamsEditor(createJsonState(next, []));
  };

  const toggleSectionOpen = (
    setter: (updater: (prev: Set<string>) => Set<string>) => void,
    id: string,
  ) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAddCustomParamInline = (entry: ModelLibraryEntry) => {
    const list = Array.isArray(entry.customParams) ? entry.customParams : [];
    if (list.length >= 30) {
      alert('自定义参数最多 30 个');
      return;
    }
    const next = [...list, { name: `param_${list.length + 1}`, values: [''], override: false }];
    updateLibraryEntry({ customParams: next }, entry);
    if (selectedLibraryId === entry.id) {
      setCustomParamsEditor(createJsonState(next, []));
    }
  };

  const handleUpdateCustomParam = (
    entry: ModelLibraryEntry,
    index: number,
    field: 'name' | 'value',
    value: string,
  ) => {
    const list = Array.isArray(entry.customParams) ? entry.customParams : [];
    const next = list.map((param, idx) => {
      if (idx !== index) return param;
      if (field === 'name') return { ...param, name: value };
      const values = Array.isArray(param.values) ? param.values.slice() : [];
      values[0] = value;
      return { ...param, values };
    });
    updateLibraryEntry({ customParams: next }, entry);
    if (selectedLibraryId === entry.id) {
      setCustomParamsEditor(createJsonState(next, []));
    }
  };

  const handleRemoveCustomParam = (entry: ModelLibraryEntry, index: number) => {
    const list = Array.isArray(entry.customParams) ? entry.customParams : [];
    const next = list.filter((_, idx) => idx !== index);
    updateLibraryEntry({ customParams: next }, entry);
    if (selectedLibraryId === entry.id) {
      setCustomParamsEditor(createJsonState(next, []));
    }
  };

  const handlePreviewTemplate = () => {
    if (!selectedLibrary) return;
    const template = templateDraft ?? selectedLibrary.requestTemplate;
    const provider = providers.find((p) => p.id === previewProviderId) || providers[0];
    if (!provider) {
      setPreviewError('请先添加供应商');
      return;
    }
    try {
      const customParams = selectedLibrary.customParams ?? [];
      const providerBase = (provider.baseUrl || '').replace(/\/+$/, '') || '/api';
      const built = buildRequestFromTemplate({
        template,
        baseUrl: providerBase,
        provider: { ...provider },
        model: {
          id: selectedLibrary.modelName,
          modelName: selectedLibrary.modelName,
          providerId: provider.id,
          type: selectedLibrary.type,
        },
        inputs: previewInputs,
        customParams: buildCustomParamsMap(customParams),
        requestId: 'request-id',
      });
      const baseResult: PreviewRequest = {
        url: built.url,
        method: built.method,
        headers: built.headers,
        body: built.resolvedTemplate.body ?? null,
      };
      const previewPatch =
        selectedLibrary.previewOverrideEnabled && selectedLibrary.previewOverridePatch
          ? selectedLibrary.previewOverridePatch
          : null;
      const previewResultData = applyRequestPatch(baseResult, previewPatch);
      setPreviewResult(JSON.stringify(previewResultData, null, 2));

      const finalPatch =
        selectedLibrary.requestOverrideEnabled && selectedLibrary.requestOverridePatch
          ? selectedLibrary.requestOverridePatch
          : null;
      const finalResult = applyRequestPatch(baseResult, finalPatch);

      const baseUrl = providerBase;
      const endpoint = built.resolvedTemplate.endpoint?.startsWith('http')
        ? built.resolvedTemplate.endpoint
        : `${baseUrl}${built.resolvedTemplate.endpoint?.startsWith('/') ? '' : '/'}${
            built.resolvedTemplate.endpoint || ''
          }`;
      const requestMethod = (previewResultData.method || 'POST').toLowerCase();
      const pythonSnippet = [
        'import requests, json',
        `BASE_URL = "${baseUrl || '/api'}"`,
        'API_KEY = "YOUR_API_KEY"',
        `url = "${previewResultData.url || endpoint}"`,
        'headers = {"Authorization": f"Bearer {API_KEY}", "Content-Type": "application/json"}',
        `payload = json.loads('''${JSON.stringify(previewResultData.body ?? {}, null, 2)}''')`,
        `resp = requests.${requestMethod}(url, headers=headers, json=payload)`,
        'print(resp.json())',
      ].join('\n');
      setPreviewPython(pythonSnippet);
      setFinalPreviewResult(JSON.stringify(finalResult, null, 2));
      setPreviewError(null);
    } catch (error) {
      setPreviewError('生成预览失败，请检查请求模板');
    }
  };

  const buildTemplatePreview = (template: RequestTemplate, entry: ModelLibraryEntry) => {
    const provider = providers.find((p) => p.id === previewProviderId) || providers[0];
    if (!provider) return null;
    try {
      const customParams = entry.customParams ?? [];
      const providerBase = (provider.baseUrl || '').replace(/\/+$/, '') || '/api';
      const built = buildRequestFromTemplate({
        template,
        baseUrl: providerBase,
        provider: { ...provider },
        model: {
          id: entry.modelName,
          modelName: entry.modelName,
          providerId: provider.id,
          type: entry.type,
        },
        inputs: previewInputs,
        customParams: buildCustomParamsMap(customParams),
        requestId: 'request-id',
      });
      return {
        url: built.url,
        method: built.method,
        headers: built.headers,
        body: built.resolvedTemplate.body ?? null,
      } as PreviewRequest;
    } catch (error) {
      return null;
    }
  };

  return (
    <div className="p-5 space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <h4 className={`text-sm font-semibold ${isDark ? 'text-zinc-200' : 'text-zinc-800'}`}>
            模型接口配置
          </h4>
          <p className={`text-[11px] mt-1 ${isDark ? 'text-zinc-500' : 'text-zinc-500'}`}>
            管理模型能力目录与后端网关配置，第三方凭据仅作为兼容高级选项。
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            className={tabClass('config')}
            onClick={() => setActiveTab('config')}
          >
            接口配置
          </Button>
          <Button
            variant="secondary"
            className={tabClass('library')}
            onClick={() => setActiveTab('library')}
          >
            模型库
          </Button>
        </div>
      </div>

      {activeTab === 'config' && (
        <div className="space-y-4">
          <input
            ref={apiBundleFileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleImportBundleFile}
          />

          <div className={`rounded-lg border ${panelClass}`}>
            <button
              className={`w-full flex items-center justify-between px-4 py-3 text-left ${
                isDark ? 'text-zinc-200' : 'text-zinc-800'
              }`}
              onClick={() => setBaseSettingsOpen((prev) => !prev)}
            >
              <div className="flex items-center gap-2">
                <span className={`transition-transform ${baseSettingsOpen ? '' : '-rotate-90'}`}>
                  <ChevronDown size={14} />
                </span>
                <span className="text-xs font-semibold">基础设置</span>
              </div>
              <span className="text-[10px] text-zinc-500">可选配置</span>
            </button>
            {baseSettingsOpen && (
              <div className="px-4 pb-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Backend-first Config</label>
                    <div className={`${inputClass} min-h-[40px] flex items-center text-zinc-500`}>
                      前端已不再保存全局 API Key
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>Jimeng 本地服务</label>
                    <div className="flex items-center gap-2 mt-1">
                      <input
                        type="checkbox"
                        checked={jimengUseLocalFile}
                        onChange={(e) => setJimengUseLocalFile(e.target.checked)}
                      />
                      <span className={`text-xs ${isDark ? 'text-zinc-300' : 'text-zinc-700'}`}>
                        使用本地代理文件
                      </span>
                    </div>
                    <div className={hintClass}>用于连接本地后端服务，支持大文件保存和处理</div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className={`rounded-xl border p-4 ${panelClass}`}>
            <div>
              <div className={labelClass}>API 配置备份</div>
              <div className={hintClass}>建议定期导出，便于跨环境复用</div>
            </div>
            <div className="grid grid-cols-2 gap-3 mt-4">
              <Button
                className="h-10 text-xs px-4 justify-center"
                variant="secondary"
                onClick={handleExportBundle}
              >
                <Download size={14} className="mr-2" /> 导出 API Keys
              </Button>
              <Button
                className="h-10 text-xs px-4 justify-center"
                variant="secondary"
                onClick={() => apiBundleFileRef.current?.click()}
              >
                <Upload size={14} className="mr-2" /> 导入 API 配置
              </Button>
            </div>
            <div className="text-[10px] text-zinc-500 mt-2">
              导出包含：Provider 配置、模型库、所有模型配置。敏感凭据不应由前端持久化。
            </div>
            {importError && <div className="text-xs text-red-500 mt-2">{importError}</div>}
          </div>

          <div className={`rounded-xl border p-4 ${panelClass}`}>
            <div>
              <div className={labelClass}>API 运行状态管理</div>
              <div className={hintClass}>
                黑名单 = 积分耗尽，暂停 = 临时错误（60 分钟后自动恢复）
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 mt-3">
              <Button
                className={`h-11 text-xs px-4 justify-center ${
                  isDark
                    ? 'bg-red-950/60 text-red-200 border-red-800 hover:bg-red-900/70 shadow-[0_10px_22px_rgba(127,29,29,0.28)]'
                    : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100 shadow-[0_8px_18px_rgba(239,68,68,0.12)]'
                }`}
                onClick={() => handleOpsAction('清空黑名单')}
              >
                <RefreshCw size={14} className="mr-2" /> 清空黑名单
              </Button>
              <Button
                className={`h-11 text-xs px-4 justify-center ${
                  isDark
                    ? 'bg-amber-950/60 text-amber-200 border-amber-800 hover:bg-amber-900/70 shadow-[0_10px_22px_rgba(146,64,14,0.28)]'
                    : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100 shadow-[0_8px_18px_rgba(245,158,11,0.14)]'
                }`}
                onClick={() => handleOpsAction('清空暂停')}
              >
                <ShieldOff size={14} className="mr-2" /> 清空暂停
              </Button>
              <Button
                className={`h-11 text-xs px-4 justify-center ${
                  isDark
                    ? 'bg-blue-950/60 text-blue-200 border-blue-800 hover:bg-blue-900/70 shadow-[0_10px_22px_rgba(30,64,175,0.28)]'
                    : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 shadow-[0_8px_18px_rgba(59,130,246,0.14)]'
                }`}
                onClick={() => handleOpsAction('重置熔断')}
              >
                <Bolt size={14} className="mr-2" /> 重置熔断
              </Button>
            </div>
          </div>

          <div className={`rounded-xl border p-4 ${panelClass}`}>
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className={labelClass}>接口与模型列表</div>
                <div className={hintClass}>管理您的第三方模型接口。</div>
              </div>
              <Button
                className="h-10 text-xs px-4 bg-blue-600 text-white hover:bg-blue-500 border-blue-600 shadow-[0_10px_24px_rgba(37,99,235,0.22)]"
                onClick={handleAddProvider}
              >
                <Plus size={14} className="mr-1" /> 添加供应商
              </Button>
            </div>

            <div className="space-y-3">
              {providers.map((provider) => {
                const providerModels = modelsByProvider.get(provider.id) || [];
                const providerWarnings = getProviderWarnings(provider, providerModels);
                const expanded = expandedProviders.has(provider.id);
                return (
                  <div key={provider.id} className={`rounded-xl border p-3.5 ${subtleClass}`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${getProviderStatusClass(provider)}`}
                        />
                        <div>
                          <div
                            className={`text-xs font-semibold ${isDark ? 'text-zinc-200' : 'text-zinc-800'}`}
                          >
                            {provider.name || provider.id}
                          </div>
                          <div className="text-[10px] text-zinc-500">{provider.id}</div>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800/30 text-zinc-400">
                          {providerModels.length} 个模型
                        </span>
                        {typeof apiStatus[provider.id]?.latencyMs === 'number' && (
                          <span className="text-[10px] text-zinc-500">
                            {apiStatus[provider.id]?.latencyMs} ms
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="secondary"
                          className="h-7 text-xs px-3"
                          onClick={() => handleTestProvider(provider)}
                          disabled={apiTesting === provider.id}
                        >
                          {apiTesting === provider.id ? '测试中' : '测试'}
                        </Button>
                        <Button
                          variant="secondary"
                          className="h-7 w-7 p-0"
                          onClick={() => toggleProvider(provider.id)}
                        >
                          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </Button>
                        <Button
                          variant="danger"
                          className="h-7 w-7 p-0"
                          onClick={() => {
                            if (providerModels.length > 0) {
                              const ok = confirm(
                                `供应商 ${provider.name || provider.id} 被 ${providerModels.length} 个模型引用。
请先重新绑定模型，或点击“确定”同时删除这些模型。`,
                              );
                              if (!ok) return;
                              setModels((prev) =>
                                prev.filter((model) => model.providerId !== provider.id),
                              );
                            }
                            removeProvider(provider.id);
                          }}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </div>

                    {expanded && (
                      <div className="mt-3 space-y-4">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className={labelClass}>供应商名称</label>
                            <input
                              className={inputClass}
                              value={provider.name}
                              onChange={(e) =>
                                updateProviderField(provider, 'name', e.target.value)
                              }
                            />
                          </div>
                          <div>
                            <label className={labelClass}>API 类型</label>
                            <div className="flex gap-2">
                              <select
                                className={inputClass}
                                value={provider.apiType}
                                onChange={(e) =>
                                  updateProviderField(provider, 'apiType', e.target.value)
                                }
                              >
                                {API_TYPE_OPTIONS.map((option) => (
                                  <option key={option} value={option}>
                                    {option}
                                  </option>
                                ))}
                              </select>
                              <Button
                                className="h-7 text-xs px-3"
                                variant="secondary"
                                onClick={() => handleTestProvider(provider)}
                                disabled={apiTesting === provider.id}
                              >
                                {apiTesting === provider.id ? '测试中' : '测试'}
                              </Button>
                            </div>
                          </div>
                          <div>
                            <label className={labelClass}>Gateway URL</label>
                            <input
                              className={inputClass}
                              value={provider.baseUrl}
                              onChange={() => undefined}
                              readOnly
                            />
                            {providerWarnings.length > 0 && (
                              <div className="mt-1 space-y-1">
                                {providerWarnings.map((warning, idx) => (
                                  <div
                                    key={`${provider.id}-warning-${idx}`}
                                    className={`text-[11px] ${
                                      isDark ? 'text-amber-400' : 'text-amber-700'
                                    }`}
                                  >
                                    {warning}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                          <div>
                            <label className={labelClass}>Credential</label>
                            <div
                              className={`${inputClass} min-h-[40px] flex items-center text-zinc-500`}
                            >
                              由后端统一保管
                            </div>
                          </div>
                          <div>
                            <label className={labelClass}>代理 / 网关转发</label>
                            <div
                              className={`${inputClass} min-h-[40px] flex items-center text-zinc-500`}
                            >
                              兼容设置，运行时由后端统一处理
                            </div>
                          </div>
                          <div>
                            <label className={labelClass}>强制异步</label>
                            <div className="flex items-center gap-2 mt-1">
                              <input
                                type="checkbox"
                                checked={provider.forceAsync === true}
                                onChange={(e) =>
                                  upsertProvider({ ...provider, forceAsync: e.target.checked })
                                }
                              />
                              <span
                                className={`text-xs ${isDark ? 'text-zinc-300' : 'text-zinc-700'}`}
                              >
                                启用异步轮询
                              </span>
                            </div>
                            <div className={hintClass}>优先使用模型库异步配置</div>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-dashed border-zinc-400/20">
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <div className={labelClass}>模型</div>
                              <div className={hintClass}>供应商下的具体模型列表</div>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                variant="secondary"
                                className="h-7 text-xs px-3"
                                onClick={() => handleImportProviderModels(provider.id)}
                              >
                                <Upload size={14} className="mr-1" /> 导入模型
                              </Button>
                              <Button
                                variant="secondary"
                                className="h-7 text-xs px-3"
                                onClick={() => handleAddModel(provider.id)}
                              >
                                <Plus size={14} className="mr-1" /> 添加模型
                              </Button>
                            </div>
                          </div>
                          <div className="space-y-2">
                            {providerModels.map((model) => {
                              return (
                                <div
                                  key={model.id}
                                  className={`rounded-md border p-3 ${subtleClass}`}
                                >
                                  <div className="grid grid-cols-[1fr_140px_140px_auto] gap-3 items-center">
                                    <div>
                                      <label className={labelClass}>显示名称</label>
                                      <input
                                        className={inputClass}
                                        value={model.displayName || ''}
                                        onChange={(e) =>
                                          upsertModel({
                                            ...model,
                                            displayName: e.target.value,
                                          })
                                        }
                                      />
                                    </div>
                                    <div>
                                      <label className={labelClass}>模型 ID</label>
                                      <input
                                        className={inputClass}
                                        value={modelIdEdits[model.id] ?? model.id}
                                        onChange={(e) =>
                                          setModelIdEdits((prev) => ({
                                            ...prev,
                                            [model.id]: e.target.value,
                                          }))
                                        }
                                        onBlur={() => handleRenameModelId(model)}
                                      />
                                    </div>
                                    <div>
                                      <label className={labelClass}>类型</label>
                                      <select
                                        className={inputClass}
                                        value={model.type}
                                        onChange={(e) =>
                                          upsertModel({
                                            ...model,
                                            type: e.target.value,
                                          })
                                        }
                                      >
                                        {MODEL_TYPE_OPTIONS.map((option) => (
                                          <option key={option} value={option}>
                                            {option}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                    <div className="flex justify-end">
                                      <Button
                                        variant="danger"
                                        className="h-7 w-7 p-0"
                                        onClick={() => removeModel(model.id)}
                                      >
                                        <Trash2 size={14} />
                                      </Button>
                                    </div>
                                  </div>
                                  <div className="grid grid-cols-2 gap-3 mt-3">
                                    <div>
                                      <label className={labelClass}>
                                        系统调用模型ID (modelName)
                                      </label>
                                      <input
                                        className={inputClass}
                                        value={model.modelName}
                                        onChange={(e) =>
                                          upsertModel({
                                            ...model,
                                            modelName: e.target.value,
                                          })
                                        }
                                      />
                                    </div>
                                    <div>
                                      <label className={labelClass}>关联模型库</label>
                                      <select
                                        className={inputClass}
                                        value={model.libraryId || ''}
                                        onChange={(e) =>
                                          upsertModel({
                                            ...model,
                                            libraryId: e.target.value || undefined,
                                          })
                                        }
                                      >
                                        <option value="">未关联</option>
                                        {modelLibrary.map((entry) => (
                                          <option key={entry.id} value={entry.id}>
                                            {entry.displayName || entry.id}
                                          </option>
                                        ))}
                                      </select>
                                      <div className={hintClass}>
                                        模型 ID 与模型库 modelName 会自动关联
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {activeTab === 'library' && (
        <div className="space-y-4">
          <input
            ref={libraryFileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleImportLibraryFile}
          />
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className={labelClass}>模型库</div>
              <div className={hintClass}>统一维护模型能力与限制，供应商模型可直接引用。</div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                className="h-7 text-xs px-3"
                onClick={handleImportLibraryClick}
              >
                <Upload size={14} className="mr-1" /> 导入模型
              </Button>
              <Button
                variant="secondary"
                className="h-7 w-7 p-0"
                onClick={() => setLibraryDetailsOpen((prev) => !prev)}
                title={libraryDetailsOpen ? '折叠详情' : '展开详情'}
              >
                {libraryDetailsOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </Button>
              <Button className="h-7 text-xs px-3" onClick={handleAddLibraryEntry}>
                <Plus size={14} className="mr-1" /> 添加模型
              </Button>
            </div>
          </div>
          {libraryImportError && <div className="text-xs text-red-500">{libraryImportError}</div>}

          {modelLibrary.length === 0 ? (
            <div className="text-sm text-zinc-500">暂无模型库配置，请先添加模型。</div>
          ) : (
            <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1 custom-scrollbar">
              {modelLibrary.map((entry) => {
                const isSelected = entry.id === selectedLibraryId;
                const isExpanded = isSelected && libraryDetailsOpen;
                const templateEnabled = entry.requestTemplate?.enabled !== false;
                const asyncEnabled = entry.asyncConfig?.enabled === true;
                const displayName = entry.displayName || entry.modelName || entry.id;
                const templateOpen = templateSectionOpenIds.has(entry.id);
                const asyncOpen = asyncSectionOpenIds.has(entry.id);
                const asyncPreviewOpen = asyncPreviewOpenIds.has(entry.id);
                const previewEditOpen = previewEditOpenIds.has(entry.id);
                const requestEditOpen = requestEditOpenIds.has(entry.id);
                const customParams = Array.isArray(entry.customParams) ? entry.customParams : [];
                const customParamCount = customParams.length;
                const effectiveTemplate =
                  isSelected && templateDraft ? templateDraft : entry.requestTemplate;
                const asyncStatusPreview =
                  asyncPreviewOpen && entry.asyncConfig
                    ? buildTemplatePreview(entry.asyncConfig.statusRequest, entry)
                    : null;
                const asyncOutputsPreview =
                  asyncPreviewOpen && entry.asyncConfig
                    ? buildTemplatePreview(entry.asyncConfig.outputsRequest, entry)
                    : null;

                return (
                  <div key={entry.id} className={`rounded-lg border p-3 ${panelClass}`}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-semibold ${
                            isDark ? 'text-zinc-100' : 'text-zinc-900'
                          }`}
                        >
                          {displayName}
                        </div>
                        <div className="text-[10px] text-zinc-500 truncate">
                          系统调用模型ID：{entry.modelName || entry.id}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          className={`h-7 text-[11px] rounded px-2 border outline-none ${
                            isDark
                              ? 'bg-zinc-900 border-zinc-800 text-zinc-200'
                              : isSolarized
                                ? 'bg-[#fdf6e3] border-[#eee8d5] text-zinc-800'
                                : 'bg-white border-zinc-300 text-zinc-800'
                          }`}
                          value={entry.type}
                          onChange={(e) => {
                            updateLibraryEntry({ type: e.target.value }, entry);
                            setSelectedLibraryId(entry.id);
                          }}
                        >
                          {MODEL_TYPE_OPTIONS.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                        <button
                          className={`p-1.5 rounded ${
                            isDark
                              ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                              : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200'
                          } ${templateOpen ? 'text-blue-400' : ''}`}
                          title="请求模板"
                          onClick={() => {
                            setSelectedLibraryId(entry.id);
                            setLibraryDetailsOpen(true);
                            setTemplateSectionOpenIds((prev) => new Set(prev).add(entry.id));
                          }}
                        >
                          <Code2 size={14} />
                        </button>
                        <button
                          className={`p-1.5 rounded ${
                            isDark
                              ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                              : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200'
                          }`}
                          title="复制模型"
                          onClick={() => handleDuplicateLibraryEntry(entry)}
                        >
                          <Copy size={14} />
                        </button>
                        <button
                          className={`p-1.5 rounded ${
                            isDark
                              ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                              : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200'
                          }`}
                          title="导出模型"
                          onClick={() => handleExportLibraryEntry(entry)}
                        >
                          <Download size={14} />
                        </button>
                        <button
                          className={`p-1.5 rounded ${
                            isDark
                              ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                              : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200'
                          }`}
                          title="编辑模型"
                          onClick={() => {
                            setSelectedLibraryId(entry.id);
                            setLibraryDetailsOpen(true);
                          }}
                        >
                          <PenLine size={14} />
                        </button>
                        <button
                          className={`p-1.5 rounded ${
                            isDark
                              ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                              : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200'
                          }`}
                          title={isExpanded ? '收起' : '展开'}
                          onClick={() => {
                            if (isSelected) {
                              setLibraryDetailsOpen((prev) => !prev);
                            } else {
                              setSelectedLibraryId(entry.id);
                              setLibraryDetailsOpen(true);
                            }
                          }}
                        >
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>
                        <button
                          className={`p-1.5 rounded ${
                            isDark
                              ? 'text-zinc-400 hover:text-red-400 hover:bg-zinc-800'
                              : 'text-zinc-500 hover:text-red-500 hover:bg-zinc-200'
                          }`}
                          title="删除模型"
                          onClick={() => {
                            if (confirm(`确定删除模型 ${displayName} 吗？`)) {
                              removeModelLibraryEntry(entry.id);
                            }
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {isExpanded && selectedLibrary && selectedLibrary.id === entry.id && (
                      <div className="mt-4 space-y-4">
                        <div className="grid grid-cols-[1fr_1fr_160px] gap-3">
                          <div>
                            <label className={labelClass}>显示名（仅展示）</label>
                            <input
                              className={inputClass}
                              value={entry.displayName || ''}
                              onChange={(e) =>
                                updateLibraryEntry({ displayName: e.target.value }, entry)
                              }
                            />
                          </div>
                          <div>
                            <label className={labelClass}>模型ID（系统调用）</label>
                            <input
                              className={inputClass}
                              value={entry.modelName}
                              onChange={(e) =>
                                updateLibraryEntry({ modelName: e.target.value }, entry)
                              }
                            />
                          </div>
                          <div>
                            <label className={labelClass}>接口类型</label>
                            <select
                              className={inputClass}
                              value={entry.apiType || 'openai'}
                              onChange={(e) =>
                                updateLibraryEntry({ apiType: e.target.value || undefined }, entry)
                              }
                            >
                              {API_TYPE_OPTIONS.map((option) => (
                                <option key={option} value={option}>
                                  {option === 'openai'
                                    ? 'OpenAI'
                                    : option === 'gemini'
                                      ? 'Gemini'
                                      : option === 'modelscope'
                                        ? 'ModelScope'
                                        : option === 'custom'
                                          ? 'Custom'
                                          : option}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className={`rounded-md border p-3 ${subtleClass}`}>
                          <div className="flex items-center justify-between">
                            <div className={labelClass}>自定义参数</div>
                            <Button
                              variant="secondary"
                              className="h-6 text-xs px-2"
                              onClick={() => handleAddCustomParamInline(entry)}
                            >
                              <Plus size={12} className="mr-1" /> 添加参数 ({customParamCount}/30)
                            </Button>
                          </div>
                          {customParamCount === 0 ? (
                            <div className="text-[10px] text-zinc-500 mt-2">未设置自定义参数</div>
                          ) : (
                            <div className="grid grid-cols-2 gap-2 mt-2">
                              {customParams.map((param, idx) => (
                                <div
                                  key={`${entry.id}-param-${idx}`}
                                  className="rounded border border-zinc-700/40 p-2 flex items-center gap-2"
                                >
                                  <input
                                    className={`flex-1 rounded px-2 py-1 text-[10px] border outline-none ${
                                      isDark
                                        ? 'bg-zinc-900 border-zinc-800 text-zinc-200'
                                        : isSolarized
                                          ? 'bg-[#fdf6e3] border-[#eee8d5] text-zinc-800'
                                          : 'bg-white border-zinc-300 text-zinc-800'
                                    }`}
                                    placeholder="参数名"
                                    value={param.name || ''}
                                    onChange={(e) =>
                                      handleUpdateCustomParam(entry, idx, 'name', e.target.value)
                                    }
                                  />
                                  <input
                                    className={`flex-1 rounded px-2 py-1 text-[10px] border outline-none ${
                                      isDark
                                        ? 'bg-zinc-900 border-zinc-800 text-zinc-200'
                                        : isSolarized
                                          ? 'bg-[#fdf6e3] border-[#eee8d5] text-zinc-800'
                                          : 'bg-white border-zinc-300 text-zinc-800'
                                    }`}
                                    placeholder="参数值"
                                    value={(param.values && param.values[0]) || ''}
                                    onChange={(e) =>
                                      handleUpdateCustomParam(entry, idx, 'value', e.target.value)
                                    }
                                  />
                                  <button
                                    className={`p-1 rounded ${
                                      isDark
                                        ? 'text-zinc-500 hover:text-red-300'
                                        : 'text-zinc-500 hover:text-red-500'
                                    }`}
                                    title="移除参数"
                                    onClick={() => handleRemoveCustomParam(entry, idx)}
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className={`rounded-md border ${subtleClass}`}>
                          <div className="flex items-center justify-between px-3 py-2">
                            <div className="text-xs font-medium">请求模板</div>
                            <div className="flex items-center gap-2">
                              <label
                                className={`flex items-center gap-1 text-[10px] ${
                                  isDark ? 'text-zinc-400' : 'text-zinc-600'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={(templateDraft?.enabled ?? templateEnabled) === true}
                                  onChange={(e) =>
                                    handleToggleTemplateEnabled(entry, e.target.checked)
                                  }
                                />
                                启用
                              </label>
                              <button
                                className={`p-1.5 rounded ${
                                  isDark
                                    ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                                    : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200'
                                }`}
                                title={templateOpen ? '收起' : '展开'}
                                onClick={() =>
                                  toggleSectionOpen(setTemplateSectionOpenIds, entry.id)
                                }
                              >
                                {templateOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                              </button>
                            </div>
                          </div>
                          {templateOpen && (
                            <div className="border-t border-zinc-700/30 px-3 py-3 space-y-3">
                              <div className="grid grid-cols-[1fr_120px_120px] gap-2">
                                <div>
                                  <label className={labelClass}>请求路径</label>
                                  <input
                                    className={inputClass}
                                    value={effectiveTemplate.endpoint}
                                    onChange={(e) =>
                                      setTemplateDraft((prev) =>
                                        prev ? { ...prev, endpoint: e.target.value } : prev,
                                      )
                                    }
                                  />
                                </div>
                                <div>
                                  <label className={labelClass}>方法</label>
                                  <select
                                    className={inputClass}
                                    value={effectiveTemplate.method}
                                    onChange={(e) =>
                                      setTemplateDraft((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              method: e.target.value as RequestTemplate['method'],
                                            }
                                          : prev,
                                      )
                                    }
                                  >
                                    {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((method) => (
                                      <option key={method} value={method}>
                                        {method}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className={labelClass}>BodyType</label>
                                  <select
                                    className={inputClass}
                                    value={effectiveTemplate.bodyType}
                                    onChange={(e) =>
                                      setTemplateDraft((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              bodyType: e.target
                                                .value as RequestTemplate['bodyType'],
                                            }
                                          : prev,
                                      )
                                    }
                                  >
                                    {['json', 'multipart', 'raw', 'auto'].map((bodyType) => (
                                      <option key={bodyType} value={bodyType}>
                                        {bodyType}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className={labelClass}>请求头（JSON）</label>
                                  <textarea
                                    className={`w-full h-28 rounded px-2 py-1 text-[10px] border outline-none ${
                                      isDark
                                        ? 'bg-zinc-900 border-zinc-800 text-zinc-200'
                                        : isSolarized
                                          ? 'bg-[#fdf6e3] border-[#eee8d5] text-zinc-800'
                                          : 'bg-white border-zinc-300 text-zinc-800'
                                    }`}
                                    value={templateHeadersEditor.value}
                                    onChange={(e) =>
                                      setTemplateHeadersEditor({
                                        value: e.target.value,
                                        error: null,
                                      })
                                    }
                                  />
                                  {templateHeadersEditor.error && (
                                    <div className="text-[10px] text-red-500 mt-1">
                                      {templateHeadersEditor.error}
                                    </div>
                                  )}
                                </div>
                                <div>
                                  <label className={labelClass}>请求体（JSON / Raw）</label>
                                  <textarea
                                    className={`w-full h-28 rounded px-2 py-1 text-[10px] border outline-none ${
                                      isDark
                                        ? 'bg-zinc-900 border-zinc-800 text-zinc-200'
                                        : isSolarized
                                          ? 'bg-[#fdf6e3] border-[#eee8d5] text-zinc-800'
                                          : 'bg-white border-zinc-300 text-zinc-800'
                                    }`}
                                    value={templateBodyEditor.value}
                                    onChange={(e) =>
                                      setTemplateBodyEditor({ value: e.target.value, error: null })
                                    }
                                  />
                                  {templateBodyEditor.error && (
                                    <div className="text-[10px] text-red-500 mt-1">
                                      {templateBodyEditor.error}
                                    </div>
                                  )}
                                </div>
                                <div>
                                  <label className={labelClass}>Query（JSON）</label>
                                  <textarea
                                    className={`w-full h-20 rounded px-2 py-1 text-[10px] border outline-none ${
                                      isDark
                                        ? 'bg-zinc-900 border-zinc-800 text-zinc-200'
                                        : isSolarized
                                          ? 'bg-[#fdf6e3] border-[#eee8d5] text-zinc-800'
                                          : 'bg-white border-zinc-300 text-zinc-800'
                                    }`}
                                    value={templateQueryEditor.value}
                                    onChange={(e) =>
                                      setTemplateQueryEditor({ value: e.target.value, error: null })
                                    }
                                  />
                                  {templateQueryEditor.error && (
                                    <div className="text-[10px] text-red-500 mt-1">
                                      {templateQueryEditor.error}
                                    </div>
                                  )}
                                </div>
                                <div>
                                  <label className={labelClass}>Files（JSON）</label>
                                  <textarea
                                    className={`w-full h-20 rounded px-2 py-1 text-[10px] border outline-none ${
                                      isDark
                                        ? 'bg-zinc-900 border-zinc-800 text-zinc-200'
                                        : isSolarized
                                          ? 'bg-[#fdf6e3] border-[#eee8d5] text-zinc-800'
                                          : 'bg-white border-zinc-300 text-zinc-800'
                                    }`}
                                    value={templateFilesEditor.value}
                                    onChange={(e) =>
                                      setTemplateFilesEditor({ value: e.target.value, error: null })
                                    }
                                  />
                                  {templateFilesEditor.error && (
                                    <div className="text-[10px] text-red-500 mt-1">
                                      {templateFilesEditor.error}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className={labelClass}>超时（ms）</label>
                                  <input
                                    className={inputClass}
                                    value={effectiveTemplate.timeoutMs ?? ''}
                                    onChange={(e) =>
                                      setTemplateDraft((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              timeoutMs: e.target.value
                                                ? Number(e.target.value)
                                                : null,
                                            }
                                          : prev,
                                      )
                                    }
                                  />
                                </div>
                                <div>
                                  <label className={labelClass}>响应解析器</label>
                                  <input
                                    className={inputClass}
                                    value={effectiveTemplate.responseParser || ''}
                                    onChange={(e) =>
                                      setTemplateDraft((prev) =>
                                        prev ? { ...prev, responseParser: e.target.value } : prev,
                                      )
                                    }
                                    placeholder="例如: openai.image / jimeng.video"
                                  />
                                </div>
                              </div>
                              <div className="text-[10px] text-zinc-500">
                                变量示例：{'{{prompt}}'}, {'{{duration:number}}'},{' '}
                                {'{{image:blob}}'}, {'{{size}}'}
                              </div>
                              <div className="flex justify-end gap-2">
                                <Button className="h-6 text-xs px-3" onClick={handleSaveTemplate}>
                                  保存模板
                                </Button>
                                <Button
                                  variant="secondary"
                                  className="h-6 text-xs px-3"
                                  onClick={() => {
                                    if (!selectedLibrary) return;
                                    setTemplateDraft(selectedLibrary.requestTemplate);
                                    setTemplateHeadersEditor(
                                      createJsonState(
                                        selectedLibrary.requestTemplate.headers ?? {},
                                        {},
                                      ),
                                    );
                                    setTemplateBodyEditor(
                                      createJsonState(
                                        selectedLibrary.requestTemplate.body ?? {},
                                        {},
                                      ),
                                    );
                                    setTemplateQueryEditor(
                                      createJsonState(
                                        selectedLibrary.requestTemplate.query ?? {},
                                        {},
                                      ),
                                    );
                                    setTemplateFilesEditor(
                                      createJsonState(
                                        selectedLibrary.requestTemplate.files ?? {},
                                        {},
                                      ),
                                    );
                                  }}
                                >
                                  重置
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className={`rounded-md border ${subtleClass}`}>
                          <div className="flex items-center justify-between px-3 py-2">
                            <div className="text-xs font-medium">异步任务（通用轮询）</div>
                            <div className="flex items-center gap-2">
                              <label
                                className={`flex items-center gap-1 text-[10px] ${
                                  isDark ? 'text-zinc-400' : 'text-zinc-600'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={asyncEnabled}
                                  onChange={(e) =>
                                    handleToggleAsyncEnabled(entry, e.target.checked)
                                  }
                                />
                                启用
                              </label>
                              <button
                                className={`p-1.5 rounded ${
                                  isDark
                                    ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                                    : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200'
                                }`}
                                title={asyncPreviewOpen ? '隐藏预览' : '查看预览'}
                                onClick={() => toggleSectionOpen(setAsyncPreviewOpenIds, entry.id)}
                              >
                                <Eye
                                  size={14}
                                  className={asyncPreviewOpen ? 'text-blue-500' : ''}
                                />
                              </button>
                              <button
                                className={`p-1.5 rounded ${
                                  isDark
                                    ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                                    : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200'
                                }`}
                                title={asyncOpen ? '收起' : '展开'}
                                onClick={() => toggleSectionOpen(setAsyncSectionOpenIds, entry.id)}
                              >
                                {asyncOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                              </button>
                            </div>
                          </div>
                          {asyncOpen && (
                            <div className="border-t border-zinc-700/30 px-3 py-3">
                              <textarea
                                className={`w-full h-40 rounded px-2 py-1 text-[10px] border outline-none ${
                                  isDark
                                    ? 'bg-zinc-900 border-zinc-800 text-zinc-200'
                                    : isSolarized
                                      ? 'bg-[#fdf6e3] border-[#eee8d5] text-zinc-800'
                                      : 'bg-white border-zinc-300 text-zinc-800'
                                }`}
                                value={asyncEditor.value}
                                onChange={(e) =>
                                  setAsyncEditor({ value: e.target.value, error: null })
                                }
                              />
                              {asyncEditor.error && (
                                <div className="text-[10px] text-red-500 mt-1">
                                  {asyncEditor.error}
                                </div>
                              )}
                              <div className={hintClass}>
                                变量示例：{'{{requestId}}'}, {'{{provider.key}}'},{' '}
                                {'{{provider.baseUrl}}'}
                              </div>
                              <div className="flex justify-end gap-2 mt-2">
                                <Button
                                  className="h-6 text-xs px-3"
                                  onClick={handleSaveAsyncConfig}
                                >
                                  保存异步配置
                                </Button>
                                <Button
                                  variant="secondary"
                                  className="h-6 text-xs px-3"
                                  onClick={() =>
                                    setAsyncEditor(
                                      createJsonState(
                                        selectedLibrary.asyncConfig ?? { enabled: false },
                                      ),
                                    )
                                  }
                                >
                                  重置
                                </Button>
                              </div>
                              {asyncPreviewOpen && (
                                <div className={`mt-2 rounded-md border p-2 ${subtleClass}`}>
                                  <div
                                    className={`text-[10px] mb-1 ${
                                      isDark ? 'text-zinc-500' : 'text-zinc-600'
                                    }`}
                                  >
                                    状态请求预览
                                  </div>
                                  {entry.asyncConfig ? (
                                    <pre
                                      className={`text-[10px] whitespace-pre-wrap ${
                                        isDark ? 'text-zinc-300' : 'text-zinc-700'
                                      }`}
                                    >
                                      {asyncStatusPreview
                                        ? JSON.stringify(asyncStatusPreview, null, 2)
                                        : '未配置'}
                                    </pre>
                                  ) : (
                                    <div
                                      className={`text-[10px] ${
                                        isDark ? 'text-zinc-600' : 'text-zinc-500'
                                      }`}
                                    >
                                      未配置
                                    </div>
                                  )}
                                  <div
                                    className={`text-[10px] mt-2 mb-1 ${
                                      isDark ? 'text-zinc-500' : 'text-zinc-600'
                                    }`}
                                  >
                                    结果请求预览
                                  </div>
                                  {entry.asyncConfig ? (
                                    <pre
                                      className={`text-[10px] whitespace-pre-wrap ${
                                        isDark ? 'text-zinc-300' : 'text-zinc-700'
                                      }`}
                                    >
                                      {asyncOutputsPreview
                                        ? JSON.stringify(asyncOutputsPreview, null, 2)
                                        : '未配置'}
                                    </pre>
                                  ) : (
                                    <div
                                      className={`text-[10px] ${
                                        isDark ? 'text-zinc-600' : 'text-zinc-500'
                                      }`}
                                    >
                                      未配置
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        <div className={`rounded-md border p-3 ${subtleClass}`}>
                          <div className="flex items-center justify-between mb-1">
                            <div className={labelClass}>请求预览（JSON）</div>
                            <div className="flex items-center gap-2">
                              <label
                                className={`flex items-center gap-1 text-[10px] ${
                                  isDark ? 'text-zinc-400' : 'text-zinc-600'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={entry.previewOverrideEnabled === true}
                                  onChange={(e) =>
                                    updateLibraryEntry(
                                      { previewOverrideEnabled: e.target.checked },
                                      entry,
                                    )
                                  }
                                />
                                修改覆盖
                              </label>
                              <button
                                className={`p-1.5 rounded ${
                                  isDark
                                    ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                                    : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200'
                                }`}
                                title={previewEditOpen ? '取消编辑' : '编辑预览'}
                                onClick={() => {
                                  if (!previewEditOpen) {
                                    setPreviewOverrideEditor({
                                      value: previewResult || '{\n}',
                                      error: null,
                                    });
                                  }
                                  toggleSectionOpen(setPreviewEditOpenIds, entry.id);
                                }}
                              >
                                <PenLine
                                  size={14}
                                  className={previewEditOpen ? 'text-blue-500' : ''}
                                />
                              </button>
                            </div>
                          </div>
                          <div className={hintClass}>Endpoint: {effectiveTemplate.endpoint}</div>
                          {previewEditOpen ? (
                            <div className="mt-2">
                              <textarea
                                className={`w-full h-40 rounded px-2 py-1 text-[10px] border outline-none ${
                                  isDark
                                    ? 'bg-zinc-900 border-zinc-800 text-zinc-200'
                                    : isSolarized
                                      ? 'bg-[#fdf6e3] border-[#eee8d5] text-zinc-800'
                                      : 'bg-white border-zinc-300 text-zinc-800'
                                }`}
                                value={previewOverrideEditor.value}
                                onChange={(e) =>
                                  setPreviewOverrideEditor({ value: e.target.value, error: null })
                                }
                              />
                              {previewOverrideEditor.error && (
                                <div className="text-[10px] text-red-500 mt-1">
                                  {previewOverrideEditor.error}
                                </div>
                              )}
                              <div className="flex items-center justify-end gap-2 mt-2">
                                <Button
                                  className="h-6 text-xs px-3"
                                  onClick={() => {
                                    handleSavePreviewOverride();
                                    setPreviewEditOpenIds((prev) => {
                                      const next = new Set(prev);
                                      next.delete(entry.id);
                                      return next;
                                    });
                                  }}
                                >
                                  保存
                                </Button>
                                <Button
                                  variant="secondary"
                                  className="h-6 text-xs px-3"
                                  onClick={() => {
                                    setPreviewEditOpenIds((prev) => {
                                      const next = new Set(prev);
                                      next.delete(entry.id);
                                      return next;
                                    });
                                    setPreviewOverrideEditor(
                                      createJsonState(entry.previewOverridePatch ?? {}, {}),
                                    );
                                  }}
                                >
                                  取消
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <pre
                              className={`mt-2 text-[10px] whitespace-pre-wrap rounded p-2 border ${
                                isDark
                                  ? 'bg-zinc-900 border-zinc-800 text-zinc-200'
                                  : isSolarized
                                    ? 'bg-[#fdf6e3] border-[#eee8d5] text-zinc-800'
                                    : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                              }`}
                            >
                              {previewResult || '未生成预览'}
                            </pre>
                          )}
                          {previewError && (
                            <div className="text-[10px] text-red-500 mt-2">{previewError}</div>
                          )}
                          <div className="text-[10px] text-zinc-500 mt-3">Python 示例</div>
                          <pre
                            className={`mt-1 text-[10px] whitespace-pre-wrap rounded p-2 border ${
                              isDark
                                ? 'bg-zinc-900 border-zinc-800 text-zinc-200'
                                : isSolarized
                                  ? 'bg-[#fdf6e3] border-[#eee8d5] text-zinc-800'
                                  : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                            }`}
                          >
                            {previewPython || '未生成预览'}
                          </pre>
                          <div className="mt-3 pt-2 border-t border-dashed border-zinc-400/30">
                            <div className="flex items-center justify-between mb-1">
                              <div
                                className={`text-[10px] ${
                                  isDark ? 'text-zinc-500' : 'text-zinc-600'
                                }`}
                              >
                                最终请求预览
                              </div>
                              <div className="flex items-center gap-2">
                                <label
                                  className={`flex items-center gap-1 text-[10px] ${
                                    isDark ? 'text-zinc-400' : 'text-zinc-600'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={entry.requestOverrideEnabled === true}
                                    onChange={(e) =>
                                      updateLibraryEntry(
                                        { requestOverrideEnabled: e.target.checked },
                                        entry,
                                      )
                                    }
                                  />
                                  修改覆盖
                                </label>
                                <button
                                  className={`p-1.5 rounded ${
                                    isDark
                                      ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                                      : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200'
                                  }`}
                                  title={requestEditOpen ? '取消编辑' : '编辑请求'}
                                  onClick={() => {
                                    if (!requestEditOpen) {
                                      setRequestOverrideEditor({
                                        value: finalPreviewResult || '{\n}',
                                        error: null,
                                      });
                                    }
                                    toggleSectionOpen(setRequestEditOpenIds, entry.id);
                                  }}
                                >
                                  <PenLine
                                    size={14}
                                    className={requestEditOpen ? 'text-blue-500' : ''}
                                  />
                                </button>
                              </div>
                            </div>
                            <div
                              className={`text-[10px] mb-1 ${
                                isDark ? 'text-zinc-600' : 'text-zinc-500'
                              }`}
                            >
                              模板状态：{templateEnabled ? '已启用' : '未启用'} · BodyType:{' '}
                              {effectiveTemplate.bodyType || 'json'}
                            </div>
                            {requestEditOpen ? (
                              <div className="space-y-2">
                                <textarea
                                  className={`w-full h-40 rounded px-2 py-1 text-[10px] border outline-none ${
                                    isDark
                                      ? 'bg-zinc-900 border-zinc-800 text-zinc-200'
                                      : isSolarized
                                        ? 'bg-[#fdf6e3] border-[#eee8d5] text-zinc-800'
                                        : 'bg-white border-zinc-300 text-zinc-800'
                                  }`}
                                  value={requestOverrideEditor.value}
                                  onChange={(e) =>
                                    setRequestOverrideEditor({ value: e.target.value, error: null })
                                  }
                                />
                                {requestOverrideEditor.error && (
                                  <div className="text-[10px] text-red-500">
                                    {requestOverrideEditor.error}
                                  </div>
                                )}
                                <div className="flex items-center justify-end gap-2">
                                  <Button
                                    className="h-6 text-xs px-3"
                                    onClick={() => {
                                      handleSaveRequestOverride();
                                      setRequestEditOpenIds((prev) => {
                                        const next = new Set(prev);
                                        next.delete(entry.id);
                                        return next;
                                      });
                                    }}
                                  >
                                    保存
                                  </Button>
                                  <Button
                                    variant="secondary"
                                    className="h-6 text-xs px-3"
                                    onClick={() => {
                                      setRequestEditOpenIds((prev) => {
                                        const next = new Set(prev);
                                        next.delete(entry.id);
                                        return next;
                                      });
                                      setRequestOverrideEditor(
                                        createJsonState(entry.requestOverridePatch ?? {}, {}),
                                      );
                                    }}
                                  >
                                    取消
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <pre
                                className={`text-[10px] whitespace-pre-wrap rounded p-2 border ${
                                  isDark
                                    ? 'bg-zinc-900 border-zinc-800 text-zinc-200'
                                    : isSolarized
                                      ? 'bg-[#fdf6e3] border-[#eee8d5] text-zinc-800'
                                      : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                                }`}
                              >
                                {finalPreviewResult || '请求模板为空'}
                              </pre>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
