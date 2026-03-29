import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import {
  getBackendProviderConfig,
  saveBackendProviderConfig,
} from '../api/providers';
import { testBackendProviderConnection } from '../api/chat';
import { useProviderStore } from '../stores/providerStore';
import { useModelStore } from '../stores/modelStore';
import { useModelLibraryStore } from '../stores/modelLibraryStore';
import type {
  ApiBundle,
  AsyncConfig,
  CustomParam,
  ModelConfig,
  ModelLibraryEntry,
  ModelType,
  RequestTemplate,
} from '../domains/ai/types';
import './ApiConfigPage.css';

/* ── 常量 ── */
const API_TYPES = ['openai', 'openai-responses', 'anthropic-messages', 'gemini', 'modelscope', 'custom']; // API 协议
const MODEL_TYPES: ModelType[] = ['Chat', 'Image', 'Video', 'ChatImage']; // 模型类型

/* ── 供应商 UI 定义 — 右侧栏按此列表渲染 ── */
const PROVIDER_DEFS: { id: string; name: string; color: string; abbr: string; apiType: string }[] = [
  { id: 'openai', name: 'OpenAI', color: '#10a37f', abbr: 'AI', apiType: 'openai' },
  { id: 'google', name: 'Google / Gemini', color: '#4285f4', abbr: 'G', apiType: 'openai' },
  { id: 'deepseek', name: 'DeepSeek', color: '#5b6ef5', abbr: 'DS', apiType: 'openai' },
  { id: 'midjourney', name: 'Midjourney', color: '#b042ff', abbr: 'MJ', apiType: 'openai' },
  { id: 'jimeng', name: '即梦 Jimeng', color: '#ff6b6b', abbr: '即', apiType: 'openai' },
  { id: 'veo', name: 'Google Veo', color: '#34a853', abbr: 'V', apiType: 'openai' },
  { id: 'grok', name: 'Grok', color: '#1da1f2', abbr: 'Gk', apiType: 'openai' },
  { id: 'codeproxy', name: 'CodeProxy', color: '#f97316', abbr: 'CP', apiType: 'anthropic-messages' },
]; // 默认供应商

/* ── 供应商草稿 ── */
type ProviderDraft = {
  id: string; name: string; baseUrl: string; apiKey: string;
  apiType: string; enabled: boolean; hasApiKey: boolean;
  color: string; abbr: string;
};

/* ── 连接测试 ── */
type TestState = { status: 'idle' | 'testing' | 'success' | 'error'; msg: string };

/* ── JSON 编辑器 ── */
type JE = { value: string; error: string | null };
const jsonState = (v: unknown, fb: unknown = {}): JE => ({ value: JSON.stringify(v ?? fb, null, 2), error: null });
const jsonParse = <T,>(s: JE): T | null => { try { return JSON.parse(s.value) as T; } catch { return null; } };

/* ── 默认模板 ── */
const defaultTemplate = (type: string): RequestTemplate => {
  if (type === 'Video') return { enabled: true, endpoint: '/v1/video/generations', method: 'POST', bodyType: 'json', headers: { 'Content-Type': 'application/json' }, body: { model: '{{modelName}}', prompt: '{{prompt}}', duration: '{{duration:number}}', ratio: '{{ratio}}' } };
  if (type === 'Image') return { enabled: true, endpoint: '/v1/images/generations', method: 'POST', bodyType: 'json', headers: { 'Content-Type': 'application/json' }, body: { model: '{{modelName}}', prompt: '{{prompt}}', size: '{{size}}' } };
  return { enabled: true, endpoint: '/v1/chat/completions', method: 'POST', bodyType: 'json', headers: { 'Content-Type': 'application/json' }, body: { model: '{{modelName}}', messages: [{ role: 'user', content: '{{prompt}}' }], stream: false } };
}; // 按类型生成请求模板

const defaultAsync = (): AsyncConfig => ({
  enabled: true, requestIdPaths: ['requestId', 'request_id', 'taskId'], pollIntervalMs: 1500, maxAttempts: 200,
  statusRequest: { enabled: true, endpoint: '/v1/tasks/status', method: 'GET', bodyType: 'json', headers: { 'Content-Type': 'application/json' }, query: { requestId: '{{requestId}}' } },
  statusPath: 'data.status', successValues: ['Success', 'Succeeded', 'FINISHED'], failureValues: ['Failed', 'Error', 'Canceled'],
  outputsRequest: { enabled: true, endpoint: '/v1/tasks/outputs', method: 'GET', bodyType: 'json', headers: { 'Content-Type': 'application/json' }, query: { requestId: '{{requestId}}' } },
  outputsPath: 'data.outputs', outputsUrlField: 'url', errorPath: 'message',
}); // 默认异步轮询

/* ── 模型类型色 ── */
const typeColor = (t: string) => {
  if (t === 'Chat') return '#22c55e';
  if (t === 'Image') return '#a855f7';
  if (t === 'Video') return '#f59e0b';
  if (t === 'ChatImage') return '#3b82f6';
  return '#52525b';
}; // 类型对应颜色

/* ══════════════════════════════════ 主组件 ══════════════════════════════════ */
export const ApiConfigPage = () => {
  /* ── 左侧栏状态 ── */
  const [drafts, setDrafts] = useState<ProviderDraft[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [sidebarFilter, setSidebarFilter] = useState('');
  const [loaded, setLoaded] = useState(false);

  /* ── 右侧面板状态 ── */
  const [keyVis, setKeyVis] = useState(false); // API Key 可见性
  const [testState, setTestState] = useState<TestState>({ status: 'idle', msg: '' });
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  /* ── 模型搜索 ── */
  const [modelFilter, setModelFilter] = useState('');

  /* ── 抽屉状态 — 模型库编辑 ── */
  const [drawerModel, setDrawerModel] = useState<ModelConfig | null>(null);
  const [tplEditor, setTplEditor] = useState<JE>(jsonState({}));
  const [asyncEditor, setAsyncEditor] = useState<JE>(jsonState({ enabled: false }));
  const [paramsEditor, setParamsEditor] = useState<JE>(jsonState([], []));
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  /* ── Zustand stores ── */
  const storeProviders = useProviderStore((s) => s.providers);
  const models = useModelStore((s) => s.models);
  const setModels = useModelStore((s) => s.setModels);
  const upsertModel = useModelStore((s) => s.upsertModel);
  const removeModel = useModelStore((s) => s.removeModel);
  const restoreProviderDefaults = useModelStore((s) => s.restoreProviderDefaults);
  const modelLibrary = useModelLibraryStore((s) => s.entries);
  const upsertLibEntry = useModelLibraryStore((s) => s.upsertEntry);
  const bundleRef = useRef<HTMLInputElement>(null);

  /* ── 当前选中的供应商草稿 ── */
  const selected = useMemo(() => drafts.find((d) => d.id === selectedId) || null, [drafts, selectedId]);

  /* ── 按选中供应商过滤的模型列表 ── */
  const providerModels = useMemo(() => {
    if (!selected) return [];
    return models.filter((m) => m.providerId === selected.id);
  }, [models, selected]); // 当前供应商的模型

  /* ── 按类型分组 ── */
  const groupedModels = useMemo(() => {
    const groups: Record<string, ModelConfig[]> = {};
    const filtered = modelFilter
      ? providerModels.filter((m) => (m.modelName || m.id).toLowerCase().includes(modelFilter.toLowerCase()))
      : providerModels;
    filtered.forEach((m) => {
      const t = m.type || 'Chat';
      if (!groups[t]) groups[t] = [];
      groups[t].push(m);
    });
    return groups;
  }, [providerModels, modelFilter]); // 分组 + 搜索

  /* ── 加载供应商配置 ── */
  const loadConfig = useCallback(async () => {
    try {
      const resp = await getBackendProviderConfig();
      const backendMap = new Map((resp.providers || []).map((p) => [p.id, p]));
      const merged: ProviderDraft[] = PROVIDER_DEFS.map((def) => {
        const r = backendMap.get(def.id);
        return {
          id: def.id, name: r?.name || def.name, baseUrl: r?.baseUrl || '', apiKey: '',
          apiType: (r?.apiType as string) || def.apiType, enabled: r?.enabled ?? true,
          hasApiKey: r?.hasApiKey ?? false, color: def.color, abbr: def.abbr,
        };
      });
      // 追加后端有但默认列表没有的供应商
      backendMap.forEach((r, id) => {
        if (!PROVIDER_DEFS.some((d) => d.id === id)) {
          merged.push({
            id, name: r.name || id, baseUrl: r.baseUrl || '', apiKey: '',
            apiType: (r.apiType as string) || 'openai', enabled: r.enabled ?? true,
            hasApiKey: r.hasApiKey ?? false, color: '#6366f1', abbr: id[0].toUpperCase(),
          });
        }
      });
      // 追加 store 中有但后端没有的供应商
      storeProviders.forEach((sp) => {
        if (!merged.some((m) => m.id === sp.id)) {
          const def = PROVIDER_DEFS.find((d) => d.id === sp.id);
          merged.push({
            id: sp.id, name: sp.name, baseUrl: sp.baseUrl || '', apiKey: '',
            apiType: (sp.apiType as string) || 'openai', enabled: sp.enabled ?? true,
            hasApiKey: false, color: def?.color || '#6366f1', abbr: def?.abbr || sp.name[0],
          });
        }
      });
      setDrafts(merged);
      if (!selectedId && merged.length > 0) setSelectedId(merged[0].id); // 默认选中第一个
      setLoaded(true);
    } catch {
      const fallback = PROVIDER_DEFS.map((d) => ({ ...d, baseUrl: '', apiKey: '', enabled: true, hasApiKey: false }));
      setDrafts(fallback);
      if (!selectedId) setSelectedId(fallback[0].id);
      setLoaded(true);
    }
  }, [storeProviders, selectedId]);

  useEffect(() => { loadConfig(); }, [loadConfig]);

  /* ── 工具函数 ── */
  const flash = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 2200); };
  const updateDraft = (id: string, patch: Partial<ProviderDraft>) => {
    setDrafts((prev) => prev.map((d) => d.id === id ? { ...d, ...patch } : d));
  };

  /* ── 保存当前供应商 ── */
  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await saveBackendProviderConfig({
        id: selected.id, name: selected.name, baseUrl: selected.baseUrl,
        apiType: selected.apiType, apiKey: selected.apiKey || undefined, enabled: selected.enabled,
      });
      flash('✓ 已保存');
      await loadConfig();
    } catch { flash('保存失败'); }
    setSaving(false);
  };

  /* ── 测试连接 ── */
  const handleTest = async () => {
    if (!selected) return;
    setTestState({ status: 'testing', msg: '' });
    // 先保存再测试
    try {
      await saveBackendProviderConfig({
        id: selected.id, name: selected.name, baseUrl: selected.baseUrl,
        apiType: selected.apiType, apiKey: selected.apiKey || undefined, enabled: selected.enabled,
      });
    } catch {}
    try {
      const resp = await testBackendProviderConnection(selected.id);
      const ok = resp.status === 'success' || resp.status === 'ok';
      setTestState({ status: ok ? 'success' : 'error', msg: resp.message || '' });
    } catch (err) {
      setTestState({ status: 'error', msg: err instanceof Error ? err.message : '失败' });
    }
  };

  /* ── 添加模型 ── */
  const handleAddModel = () => {
    if (!selected) return;
    const id = `model-${Date.now()}`;
    upsertModel({ id, providerId: selected.id, type: 'Chat', modelName: 'new-model', displayName: '新模型', enabled: true });
  };

  /* ── 打开抽屉编辑 ── */
  const openDrawer = (model: ModelConfig) => {
    setDrawerModel(model);
    const libEntry = modelLibrary.find((e) => e.id === model.libraryId || e.modelName === model.modelName);
    if (libEntry) {
      setTplEditor(jsonState(libEntry.requestTemplate, {}));
      setAsyncEditor(jsonState(libEntry.asyncConfig ?? { enabled: false }));
      setParamsEditor(jsonState(libEntry.customParams ?? [], []));
    } else {
      setTplEditor(jsonState(defaultTemplate(model.type), {}));
      setAsyncEditor(jsonState({ enabled: false }));
      setParamsEditor(jsonState([], []));
    }
  };

  /* ── 保存抽屉编辑 ── */
  const saveDrawer = () => {
    if (!drawerModel) return;
    const tpl = jsonParse<RequestTemplate>(tplEditor);
    if (!tpl) { setTplEditor((p) => ({ ...p, error: 'JSON 无效' })); return; }
    const asyncCfg = jsonParse<AsyncConfig>(asyncEditor);
    const params = jsonParse<CustomParam[]>(paramsEditor);
    const libId = drawerModel.libraryId || drawerModel.modelName || drawerModel.id;
    const entry: ModelLibraryEntry = {
      id: libId, modelName: drawerModel.modelName, displayName: drawerModel.displayName,
      type: drawerModel.type, requestTemplate: tpl,
      asyncConfig: asyncCfg || undefined,
      customParams: Array.isArray(params) ? params : undefined,
      previewOverrideEnabled: false, previewOverridePatch: null,
      requestOverrideEnabled: false, requestOverridePatch: null,
    };
    upsertLibEntry(entry);
    if (!drawerModel.libraryId) { upsertModel({ ...drawerModel, libraryId: libId }); }
    flash('✓ 模型配置已保存');
    setDrawerModel(null);
  };

  /* ── 导入 Bundle ── */
  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Partial<ApiBundle>;
      if (Array.isArray(parsed.models) && parsed.models.length) setModels(parsed.models);
      if (Array.isArray(parsed.modelLibrary) && parsed.modelLibrary.length) {
        const store = useModelLibraryStore.getState();
        store.setEntries(parsed.modelLibrary);
      }
      if (Array.isArray(parsed.providers) && parsed.providers.length) {
        await Promise.all(parsed.providers.map(p => saveBackendProviderConfig({
          id: p.id, name: p.name, baseUrl: p.baseUrl || '',
          apiType: p.apiType || 'openai', apiKey: (p as any).apiKey || undefined, enabled: p.enabled ?? true,
        }).catch(err => console.log('Failed to save provider config', err))));
        await loadConfig();
      }
      flash(`✓ 导入成功`);
    } catch { flash('解析失败'); }
    e.target.value = '';
  };

  /* ── 导出 ── */
  const handleExport = () => {
    const bundle: ApiBundle = { providers: storeProviders, models, modelLibrary };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url;
    a.download = `paicanvas-api-${new Date().toISOString().slice(0, 10)}.json`;
    a.click(); URL.revokeObjectURL(url);
  };

  /* ── 侧边栏过滤 ── */
  const filteredDrafts = sidebarFilter
    ? drafts.filter((d) => d.name.toLowerCase().includes(sidebarFilter.toLowerCase()))
    : drafts;

  if (!loaded) return (
    <div className="api-config-page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Loader2 size={20} className="api-spin" style={{ color: '#3b82f6' }} />
    </div>
  );

  /* ══════════════════════════════════ 渲染 ══════════════════════════════════ */
  return (
    <div className="api-config-page">
      {toast && <div className="api-toast">{toast}</div>}
      <input ref={bundleRef} type="file" accept=".json" style={{ display: 'none' }} onChange={handleImport} />

      {/* ── 顶部导航 ── */}
      <nav className="api-nav">
        <div className="api-nav-left">
          <span className="api-nav-logo">PAI Canvas</span>
          <div className="api-nav-divider" />
          <span className="api-nav-title">API 配置</span>
        </div>
        <div className="api-nav-actions">
          <button className="api-icon-btn" onClick={() => bundleRef.current?.click()}><Upload size={12} /> 导入</button>
          <button className="api-icon-btn" onClick={handleExport}><Download size={12} /> 导出</button>
          <button className="api-icon-btn" onClick={() => { window.location.hash = ''; }}><ArrowLeft size={12} /> 返回画布</button>
        </div>
      </nav>

      {/* ── 主体 ── */}
      <div className="api-body">
        {/* ═══════ 左侧边栏 ═══════ */}
        <aside className="api-sidebar">
          <div className="api-sidebar-search">
            <input placeholder="搜索供应商..." value={sidebarFilter} onChange={(e) => setSidebarFilter(e.target.value)} />
          </div>
          <div className="api-sidebar-list">
            {filteredDrafts.map((d) => (
              <div key={d.id}
                className={`api-sidebar-item ${selectedId === d.id ? 'is-active' : ''}`}
                onClick={() => { setSelectedId(d.id); setTestState({ status: 'idle', msg: '' }); setKeyVis(false); }}>
                <div className="api-sidebar-icon" style={{ background: d.enabled ? d.color : '#3f3f46' }}>{d.abbr}</div>
                <span className={`api-sidebar-name ${!d.enabled ? 'is-disabled' : ''}`}>{d.name}</span>
                {d.enabled ? <span className="api-sidebar-on">ON</span> : <span className="api-sidebar-off">OFF</span>}
              </div>
            ))}
          </div>
          <div className="api-sidebar-add">
            <button onClick={() => {
              const id = `provider-${Date.now()}`;
              setDrafts((p) => [...p, { id, name: '新供应商', baseUrl: '', apiKey: '', apiType: 'openai', enabled: true, hasApiKey: false, color: '#6366f1', abbr: 'N' }]);
              setSelectedId(id);
            }}><Plus size={12} /> 添加</button>
          </div>
        </aside>

        {/* ═══════ 右侧详情 ═══════ */}
        <main className="api-detail">
          {selected ? (
            <div className="api-detail-inner">
              {/* 头部 — 含启用开关 */}
              <div className="api-detail-header">
                <div className="api-detail-icon" style={{ background: selected.enabled ? selected.color : '#3f3f46' }}>{selected.abbr}</div>
                <div className="api-detail-header-text">
                  <h2>{selected.name}</h2>
                  <p>{selected.id} · {selected.apiType}</p>
                </div>
                {/* 供应商启用开关 */}
                <button className={`api-toggle ${selected.enabled ? 'is-on' : 'is-off'}`}
                  title={selected.enabled ? '已启用 — 点击禁用' : '已禁用 — 点击启用'}
                  onClick={() => updateDraft(selected.id, { enabled: !selected.enabled })}>
                  <span className="api-toggle-knob" />
                </button>
              </div>

              {/* API 密钥 */}
              <div className="api-section">
                <div className="api-section-title">🔑 API 密钥</div>
                <div className="api-input-row">
                  <input className="api-input" type={keyVis ? 'text' : 'password'}
                    value={selected.apiKey} placeholder={selected.hasApiKey ? '已配置（输入新值覆盖）' : 'API 密钥'}
                    onChange={(e) => updateDraft(selected.id, { apiKey: e.target.value })} autoComplete="off" />
                  <button className="api-input-eye" onClick={() => setKeyVis(!keyVis)}>
                    {keyVis ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                  <button className={`api-check-btn ${testState.status === 'success' ? 'is-ok' : testState.status === 'error' ? 'is-err' : ''}`}
                    disabled={testState.status === 'testing'} onClick={handleTest}>
                    {testState.status === 'testing' ? <><Loader2 size={12} className="api-spin" /> 检测中</> : testState.status === 'success' ? <><Check size={12} /> 通过</> : '检测'}
                  </button>
                </div>
                {testState.msg && <div className="api-url-hint" style={{ color: testState.status === 'success' ? '#4ade80' : testState.status === 'error' ? '#f87171' : '#3f3f46' }}>{testState.msg}</div>}
              </div>

              {/* API 地址 */}
              <div className="api-section">
                <div className="api-section-title">📍 API 地址</div>
                <div className="api-input-row">
                  <input className="api-input" value={selected.baseUrl} placeholder="https://api.openai.com"
                    onChange={(e) => updateDraft(selected.id, { baseUrl: e.target.value })} />
                </div>
                <div className="api-url-hint">预览：{selected.baseUrl || 'https://api.openai.com'}/v1/chat/completions</div>
              </div>

              {/* API Type */}
              <div className="api-type-row">
                <label>API Type</label>
                <select className="api-select" value={selected.apiType} onChange={(e) => updateDraft(selected.id, { apiType: e.target.value })}>
                  {API_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>

              {/* 保存按钮 */}
              <div className="api-save-row">
                <button className="api-save-btn" onClick={handleSave} disabled={saving}>
                  {saving ? <><Loader2 size={12} className="api-spin" /> 保存中...</> : <><Save size={12} /> 保存配置</>}
                </button>
              </div>

              <div className="api-divider" />

              {/* ═══════ 模型列表 ═══════ */}
              <div className="api-section">
                <div className="api-model-section-head">
                  <div className="api-model-section-left">
                    <div className="api-section-title" style={{ margin: 0 }}>📦 模型</div>
                    <span className="api-model-count">{providerModels.length}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input className="api-model-search" placeholder="搜索模型..."
                      value={modelFilter} onChange={(e) => setModelFilter(e.target.value)} />
                    <button className="api-icon-btn" title="恢复默认模型" onClick={() => {
                        if (selected && confirm(`是否恢复 ${selected.name} 的默认模型配置？`)) {
                          restoreProviderDefaults(selected.id);
                          flash('已恢复该供应商的默认模型');
                        }
                      }}>
                      <RotateCcw size={11} /> 恢复预设
                    </button>
                    <button className="api-icon-btn" onClick={handleAddModel}><Plus size={11} /> 添加</button>
                  </div>
                </div>

                {Object.entries(groupedModels).map(([type, items]) => (
                  <div key={type}>
                    <div className="api-model-group-title">{type}</div>
                    {items.map((model) => (
                      <div key={model.id} className={`api-model-item ${model.enabled === false ? 'is-disabled' : ''}`}>
                        <div className="api-model-dot" style={{ background: model.enabled !== false ? typeColor(model.type) : '#3f3f46' }}>
                          {model.type === 'Chat' ? '💬' : model.type === 'Image' ? '🎨' : model.type === 'Video' ? '🎬' : '🖼'}
                        </div>
                        <span className={`api-model-name ${model.enabled === false ? 'is-disabled' : ''}`}>{model.displayName || model.modelName || model.id}</span>
                        <div className="api-model-caps">
                          {model.type === 'Chat' && <div className="api-cap-dot api-cap-chat" title="对话">C</div>}
                          {model.type === 'Image' && <div className="api-cap-dot api-cap-image" title="图像">I</div>}
                          {model.type === 'Video' && <div className="api-cap-dot api-cap-video" title="视频">V</div>}
                          {(model.type === 'ChatImage' || model.type === 'Chat') && <div className="api-cap-dot api-cap-vision" title="视觉">👁</div>}
                        </div>
                        <div className="api-model-actions">
                          {/* 模型启用开关 */}
                          <button className={`api-toggle-sm ${model.enabled !== false ? 'is-on' : 'is-off'}`}
                            title={model.enabled !== false ? '已启用' : '已禁用'}
                            onClick={() => upsertModel({ ...model, enabled: model.enabled === false ? true : false })}>
                            <span className="api-toggle-sm-knob" />
                          </button>
                          <button className="api-model-action" title="高级设置" onClick={() => openDrawer(model)}>
                            <Settings size={13} />
                          </button>
                          {confirmDeleteId === model.id ? (
                            <button className="api-model-action danger" title="确认删除 (再次点击取消)" onClick={() => {
                              removeModel(model.id);
                              setConfirmDeleteId(null);
                            }} onMouseLeave={() => setTimeout(() => setConfirmDeleteId(null), 2000)}>
                              <Check size={13} style={{ color: '#ef4444' }} />
                            </button>
                          ) : (
                            <button className="api-model-action danger" title="删除" onClick={() => setConfirmDeleteId(model.id)}>
                              <Minus size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}

                {providerModels.length === 0 && (
                  <div style={{ textAlign: 'center', padding: '24px 0', color: '#3f3f46', fontSize: 12 }}>
                    暂无模型，点击上方"添加"创建
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="api-empty">
              <Settings size={28} />
              <span>从左侧选择供应商</span>
            </div>
          )}
        </main>
      </div>

      {/* ═══════ 模型库编辑抽屉 ═══════ */}
      {drawerModel && (
        <>
          <div className="api-drawer-overlay" onClick={() => setDrawerModel(null)} />
          <div className="api-drawer">
            <div className="api-drawer-head">
              <h3><Settings size={14} /> {drawerModel.displayName || drawerModel.modelName} 高级设置</h3>
              <button className="api-drawer-close" onClick={() => setDrawerModel(null)}><X size={16} /></button>
            </div>
            <div className="api-drawer-body">
              {/* 基础信息 */}
              <div className="api-drawer-section">
                <div className="api-drawer-section-title">📋 基础信息</div>
                <div className="api-drawer-grid">
                  <div className="api-drawer-field">
                    <label>显示名称</label>
                    <input value={drawerModel.displayName || ''} onChange={(e) => {
                      const next = { ...drawerModel, displayName: e.target.value };
                      setDrawerModel(next); upsertModel(next);
                    }} />
                  </div>
                  <div className="api-drawer-field">
                    <label>模型名称 (modelName)</label>
                    <input value={drawerModel.modelName || ''} onChange={(e) => {
                      const next = { ...drawerModel, modelName: e.target.value };
                      setDrawerModel(next); upsertModel(next);
                    }} />
                  </div>
                  <div className="api-drawer-field">
                    <label>类型</label>
                    <select value={drawerModel.type} onChange={(e) => {
                      const next = { ...drawerModel, type: e.target.value as ModelType };
                      setDrawerModel(next); upsertModel(next);
                    }}>
                      {MODEL_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="api-drawer-field">
                    <label>模型 ID</label>
                    <input value={drawerModel.id} readOnly style={{ opacity: 0.5 }} />
                  </div>
                </div>
              </div>

              {/* 请求模板 */}
              <div className="api-drawer-section">
                <div className="api-drawer-section-title">🔗 请求模板 (Request Template)</div>
                <textarea className="api-json-editor" value={tplEditor.value} rows={12} spellCheck={false}
                  onChange={(e) => setTplEditor({ value: e.target.value, error: null })} />
                {tplEditor.error && <div className="api-json-error">{tplEditor.error}</div>}
              </div>

              {/* 异步配置 */}
              <div className="api-drawer-section">
                <div className="api-drawer-section-title">⚡ 异步轮询 (Async Config)</div>
                <textarea className="api-json-editor" value={asyncEditor.value} rows={10} spellCheck={false}
                  onChange={(e) => setAsyncEditor({ value: e.target.value, error: null })} />
                {asyncEditor.error && <div className="api-json-error">{asyncEditor.error}</div>}
              </div>

              {/* 自定义参数 */}
              <div className="api-drawer-section">
                <div className="api-drawer-section-title">🎛️ 自定义参数 (Custom Params)</div>
                <textarea className="api-json-editor" value={paramsEditor.value} rows={5} spellCheck={false}
                  onChange={(e) => setParamsEditor({ value: e.target.value, error: null })} />
                {paramsEditor.error && <div className="api-json-error">{paramsEditor.error}</div>}
              </div>
            </div>

            <div className="api-drawer-footer">
              <button className="api-drawer-reset" onClick={() => {
                setTplEditor(jsonState(defaultTemplate(drawerModel.type)));
                setAsyncEditor(jsonState(defaultAsync()));
                setParamsEditor(jsonState([], []));
              }}>重置默认</button>
              <button className="api-drawer-save" onClick={saveDrawer}><Save size={12} /> 保存</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default ApiConfigPage;
