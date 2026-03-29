# App.jsx 模块化拆分设计文档

## 概述

### 目标

将 8476 行的 `App.jsx` 巨型文件拆分为可维护的模块化结构，提升代码可读性、可测试性和团队协作效率。

### 现状分析

| 指标           | 当前值  | 目标值           |
| -------------- | ------- | ---------------- |
| 文件行数       | 8476 行 | < 300 行         |
| useState 数量  | ~50 个  | < 10 个          |
| useEffect 数量 | ~20 个  | < 5 个           |
| 业务逻辑函数   | ~40 个  | 0 个（全部提取） |

### 已有基础设施

**Zustand Stores (5个)**

- `canvasStore.js` - 画布视图状态
- `nodesStore.js` - 节点和连接状态
- `historyStore.js` - 历史记录状态
- `settingsStore.js` - 设置状态
- `chatStore.js` - 聊天状态

**Hooks (8个)**

- `useCanvasInteraction.js` - 画布交互（已抽离）
- `useCanvasZoom.js` / `useCanvasPan.js` / `useBoxSelection.js` / `useNodeDrag.js`
- `useAutoCache.js` - 自动缓存
- `useLocalStorageState.js` - localStorage 状态
- `useNodeBatchUpdate.js` - 节点批量更新

---

## 拆分架构

```
src/
├── App.jsx                      # 精简入口 (~200行)
├── stores/
│   ├── canvasStore.js          # 现有
│   ├── nodesStore.js           # 现有
│   ├── historyStore.js         # 现有
│   ├── settingsStore.js        # 现有
│   ├── chatStore.js            # 现有
│   ├── apiConfigStore.js       # 新增：API配置
│   ├── uiStateStore.js         # 新增：UI状态（面板、右键菜单等）
│   ├── characterStore.js       # 新增：角色库
│   └── projectStore.js         # 新增：项目管理
├── hooks/
│   ├── useCanvasInteraction.js # 现有
│   ├── useAutoCache.js         # 现有
│   ├── useGeneration.js        # 新增：生成任务管理
│   ├── usePolling.js           # 新增：轮询逻辑
│   ├── usePromptFilter.js      # 新增：提示词过滤
│   ├── useProjectIO.js         # 新增：项目保存/加载
│   ├── useKeyboardShortcuts.js # 新增：快捷键处理
│   ├── useNodeConnections.js   # 新增：节点连接计算
│   └── useAutoSave.js          # 新增：自动保存
├── components/
│   ├── Layout/
│   │   ├── AppShell.jsx        # 新增：应用外壳
│   │   ├── TopBar.jsx          # 新增：顶部工具栏
│   │   └── Sidebar.jsx         # 新增：侧边栏
│   ├── Canvas/
│   │   ├── CanvasContainer.jsx # 新增：画布容器
│   │   ├── NodeRenderer.jsx    # 新增：节点渲染器
│   │   ├── ConnectionLayer.jsx # 现有
│   │   └── SelectionBox.jsx    # 新增：框选组件
│   ├── ContextMenus/
│   │   ├── CanvasContextMenu.jsx    # 新增
│   │   ├── NodeContextMenu.jsx      # 新增
│   │   ├── HistoryContextMenu.jsx   # 新增
│   │   └── SelectionContextMenu.jsx # 新增
│   └── ... (现有组件)
└── utils/
    └── consoleFilter.js        # 新增：控制台过滤
```

---

## 分阶段实施计划

### Phase 1: 状态迁移 (优先级: 高)

将 App.jsx 中的 useState 迁移到 Zustand stores。

#### 1.1 创建 `apiConfigStore.js`

**迁移内容：**

```javascript
// 从 App.jsx 迁移
const [apiConfigs, setApiConfigs] = useState(...);
const [apiTesting, setApiTesting] = useState(null);
const [apiStatus, setApiStatus] = useState({});
```

**Store 设计：**

```javascript
// src/stores/apiConfigStore.js
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useApiConfigStore = create(
  persist(
    (set, get) => ({
      configs: [],
      testing: null,
      status: {},

      setConfigs: (configs) => set({ configs }),
      updateConfig: (id, updates) =>
        set((state) => ({
          configs: state.configs.map((c) => (c.id === id ? { ...c, ...updates } : c)),
        })),
      setTesting: (testing) => set({ testing }),
      setStatus: (id, status) =>
        set((state) => ({
          status: { ...state.status, [id]: status },
        })),

      // 计算属性
      getConfigById: (id) => get().configs.find((c) => c.id === id),
      getConfigsByType: (type) => get().configs.filter((c) => c.type === type),
    }),
    { name: 'paicanvas_api_configs' },
  ),
);
```

#### 1.2 创建 `uiStateStore.js`

**迁移内容：**

```javascript
// 从 App.jsx 迁移 (~30个 useState)
const [contextMenu, setContextMenu] = useState(...);
const [historyContextMenu, setHistoryContextMenu] = useState(...);
const [frameContextMenu, setFrameContextMenu] = useState(...);
const [previewContextMenu, setPreviewContextMenu] = useState(...);
const [inputImageContextMenu, setInputImageContextMenu] = useState(...);
const [selectionContextMenu, setSelectionContextMenu] = useState(...);
const [settingsOpen, setSettingsOpen] = useState(false);
const [charactersOpen, setCharactersOpen] = useState(false);
const [batchModalOpen, setBatchModalOpen] = useState(false);
const [activeTool, setActiveTool] = useState('select');
const [activeDropdown, setActiveDropdown] = useState(null);
const [lightboxItem, setLightboxItem] = useState(null);
const [progressState, setProgressState] = useState(...);
const [isEditingProjectName, setIsEditingProjectName] = useState(false);
// ... 等等
```

**Store 设计：**

```javascript
// src/stores/uiStateStore.js
import { create } from 'zustand';

export const useUiStateStore = create((set) => ({
  // 右键菜单状态
  contextMenus: {
    canvas: { visible: false, x: 0, y: 0, worldX: 0, worldY: 0 },
    history: { visible: false, x: 0, y: 0, item: null },
    frame: { visible: false, x: 0, y: 0, nodeId: null, frame: null },
    preview: { visible: false, x: 0, y: 0, item: null },
    inputImage: { visible: false, x: 0, y: 0, nodeId: null },
    selection: { visible: false, x: 0, y: 0 },
  },

  // 面板状态
  panels: {
    settings: false,
    characters: false,
    batchModal: false,
  },

  // 工具状态
  activeTool: 'select',
  activeDropdown: null,

  // Lightbox
  lightboxItem: null,

  // 进度条
  progress: { visible: false, progress: 0, status: '', type: 'import' },

  // Actions
  showContextMenu: (type, data) =>
    set((state) => ({
      contextMenus: {
        ...state.contextMenus,
        [type]: { ...data, visible: true },
      },
    })),
  hideContextMenu: (type) =>
    set((state) => ({
      contextMenus: {
        ...state.contextMenus,
        [type]: { ...state.contextMenus[type], visible: false },
      },
    })),
  hideAllContextMenus: () =>
    set((state) => ({
      contextMenus: Object.fromEntries(
        Object.entries(state.contextMenus).map(([k, v]) => [k, { ...v, visible: false }]),
      ),
    })),
  togglePanel: (panel) =>
    set((state) => ({
      panels: { ...state.panels, [panel]: !state.panels[panel] },
    })),
  setActiveTool: (tool) => set({ activeTool: tool }),
  setActiveDropdown: (dropdown) => set({ activeDropdown: dropdown }),
  setLightboxItem: (item) => set({ lightboxItem: item }),
  setProgress: (progress) => set({ progress }),
}));
```

#### 1.3 创建 `characterStore.js`

**迁移内容：**

```javascript
// 从 App.jsx 迁移
const [characterLibrary, setCharacterLibrary] = useState(...);
const [createCharacterOpen, setCreateCharacterOpen] = useState(false);
const [createCharacterVideoSourceType, setCreateCharacterVideoSourceType] = useState('url');
const [createCharacterVideoUrl, setCreateCharacterVideoUrl] = useState('');
// ... 其他角色创建相关状态
```

#### 1.4 创建 `projectStore.js`

**迁移内容：**

```javascript
// 从 App.jsx 迁移
const [promptLibrary, setPromptLibrary] = useState(...);
const [savedFolderHistory, setSavedFolderHistory] = useState(...);
```

---

### Phase 2: 业务逻辑提取 (优先级: 高)

将复杂业务逻辑提取为独立 hooks。

#### 2.1 创建 `useGeneration.js`

**提取内容：**

- `startGeneration()` 函数 (~200行)
- 生成参数准备逻辑
- 任务状态管理

```javascript
// src/hooks/useGeneration.js
export function useGeneration() {
  const { configs } = useApiConfigStore();
  const { setHistory } = useHistoryStore();

  const startGeneration = useCallback(
    async (nodeId, params) => {
      // 生成逻辑...
    },
    [configs],
  );

  return { startGeneration };
}
```

#### 2.2 创建 `usePolling.js`

**提取内容：**

- `pollVeoJob()`, `pollSoraJob()`, `pollMidjourneyJob()` 调用封装
- 轮询状态管理
- 结果处理逻辑

#### 2.3 创建 `usePromptFilter.js`

**提取内容：**

- `filterCharacterPrompt()` (~60行)
- `filterScenePrompt()` (~50行)
- `filterCharacterPromptLocal()` (~40行)
- `filterScenePromptLocal()` (~30行)

#### 2.4 创建 `useProjectIO.js`

**提取内容：**

- `handleSaveProject()` (~100行)
- `handleLoadProject()` (~200行)
- `handleImportWorkflow()` (~50行)
- Base64 转换逻辑

#### 2.5 创建 `useKeyboardShortcuts.js`

**提取内容：**

- Delete 键删除节点逻辑
- Ctrl+滚轮缩放禁用
- 复制/粘贴节点逻辑

#### 2.6 创建 `useNodeConnections.js`

**提取内容：**

- `connectedImagesCache` useMemo
- `connectionsByNode` useMemo
- `getConnectedInputImages()`
- `getConnectedVideoInputNode()`
- `getConnectedVideoAnalyzeNode()`
- `getConnectedTextNodes()`
- `getConnectedImageForInput()`
- `getConnectedGenNodes()`

#### 2.7 创建 `useAutoSave.js`

**提取内容：**

- local-save 节点自动保存逻辑 (~100行)
- Midjourney 图片重新切割逻辑 (~60行)

---

### Phase 3: UI 组件拆分 (优先级: 中)

#### 3.1 创建 `components/Layout/TopBar.jsx`

**提取内容：**

```jsx
// 从 App.jsx 第 7745-7853 行提取
<div className="h-12 flex items-center justify-between...">
  {/* 项目名称、性能模式、下载、主题切换、清空、API设置 */}
</div>
```

**组件接口：**

```typescript
interface TopBarProps {
  onClear: () => void;
  onOpenSettings: () => void;
  onBatchDownload: () => void;
}
```

#### 3.2 创建 `components/Layout/Sidebar.jsx`

**提取内容：**

```jsx
// 从 App.jsx 第 7857-7936 行提取
<div className="w-14 border-r flex flex-col...">
  {/* 自动整理、选择、历史、角色、聊天、保存、加载 */}
</div>
```

#### 3.3 创建 `components/Canvas/CanvasContainer.jsx`

**提取内容：**

- 画布背景渲染
- 网格/点阵背景
- 缩放/平移事件处理
- 框选渲染

#### 3.4 创建 `components/Canvas/NodeRenderer.jsx`

**提取内容：**

- `renderNode()` 函数 (~700行)
- 节点类型分发逻辑
- 节点包装器（拖拽、选中状态）

**组件设计：**

```jsx
// src/components/Canvas/NodeRenderer.jsx
export function NodeRenderer({ node, isSelected, onSelect, onDrag, ... }) {
  const nodeComponents = {
    'gen-image': GenNode,
    'gen-video': GenNode,
    'input-image': InputImageNode,
    'video-input': VideoInputNode,
    'preview': PreviewNode,
    // ... 其他节点类型
  };

  const NodeComponent = nodeComponents[node.type];

  return (
    <div className="node-wrapper" ...>
      <NodeComponent node={node} ... />
    </div>
  );
}
```

#### 3.5 创建 `components/ContextMenus/` 目录

将所有右键菜单逻辑提取为独立组件：

- `CanvasContextMenu.jsx` - 画布右键菜单（添加节点）
- `NodeContextMenu.jsx` - 节点右键菜单
- `HistoryContextMenu.jsx` - 历史记录右键菜单
- `SelectionContextMenu.jsx` - 框选右键菜单

---

### Phase 4: 副作用整理 (优先级: 中)

#### 4.1 整合 localStorage 同步

将分散的 localStorage 写入 useEffect 整合到各自的 Zustand store 中，使用 `persist` 中间件。

**当前问题：**

```javascript
// App.jsx 中有 ~10 个独立的 localStorage 同步 useEffect
useEffect(() => { localStorage.setItem('paicanvas_theme', theme); }, [theme]);
useEffect(() => { localStorage.setItem('paicanvas_performance_mode', ...); }, [...]);
useEffect(() => { localStorage.setItem('paicanvas_jimeng_use_local_file', ...); }, [...]);
// ... 等等
```

**解决方案：**
在 store 中使用 `persist` 中间件自动处理。

#### 4.2 创建 `utils/consoleFilter.js`

将控制台过滤逻辑（IIFE）提取为独立模块，在 main.jsx 中调用。

```javascript
// src/utils/consoleFilter.js
export function setupConsoleFilter() {
  const originalError = console.error;
  const originalWarn = console.warn;

  const shouldFilter = (args) => {
    // 过滤逻辑...
  };

  console.error = function (...args) {
    if (shouldFilter(args)) return;
    originalError.apply(console, args);
  };

  // ...
}
```

---

### Phase 5: 最终整合 (优先级: 低)

#### 5.1 精简后的 App.jsx 结构

```jsx
// src/App.jsx (~200行)
import { AppShell } from './components/Layout/AppShell';
import { TopBar } from './components/Layout/TopBar';
import { Sidebar } from './components/Layout/Sidebar';
import { CanvasContainer } from './components/Canvas/CanvasContainer';
import { HistoryPanel } from './components/Panels/HistoryPanel';
import { CharactersPanel } from './components/Panels/CharactersPanel';
import { ChatSidebarPanel } from './components/Panels/ChatSidebarPanel';
import { ApiSettingsPanel } from './components/Panels/ApiSettingsPanel';
import { Lightbox } from './components/Common/Lightbox';
import { ArtisticProgress } from './components/Common/ArtisticProgress';
// Modals
import { BatchHistoryModal } from './components/Modals/BatchHistoryModal';
import { CreateCharacterModal } from './components/Modals/CreateCharacterModal';
// Context Menus
import { CanvasContextMenu } from './components/ContextMenus/CanvasContextMenu';
// Hooks
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
// Stores
import { useSettingsStore } from './stores/settingsStore';
import { useUiStateStore } from './stores/uiStateStore';

function PAICanvasApp() {
  const theme = useSettingsStore((s) => s.theme);
  const { panels, lightboxItem, progress } = useUiStateStore();

  // 键盘快捷键
  useKeyboardShortcuts();

  return (
    <AppShell theme={theme}>
      <ArtisticProgress {...progress} />

      <TopBar />

      <div className="flex-1 flex">
        <Sidebar />
        <HistoryPanel />
        <CharactersPanel />
        <CanvasContainer />
        <ChatSidebarPanel />
      </div>

      {/* Modals */}
      {panels.settings && <ApiSettingsPanel />}
      {panels.batchModal && <BatchHistoryModal />}
      {panels.createCharacter && <CreateCharacterModal />}

      {/* Lightbox */}
      {lightboxItem && <Lightbox />}

      {/* Context Menus */}
      <CanvasContextMenu />
    </AppShell>
  );
}

export default PAICanvasApp;
```

---

## 实施优先级矩阵

| Phase | 任务               | 影响范围 | 复杂度 | 风险 | 优先级 |
| ----- | ------------------ | -------- | ------ | ---- | ------ |
| 1.1   | apiConfigStore     | 中       | 低     | 低   | P0     |
| 1.2   | uiStateStore       | 高       | 中     | 低   | P0     |
| 2.6   | useNodeConnections | 高       | 中     | 低   | P0     |
| 2.1   | useGeneration      | 高       | 高     | 中   | P1     |
| 2.4   | useProjectIO       | 中       | 高     | 中   | P1     |
| 3.4   | NodeRenderer       | 高       | 高     | 中   | P1     |
| 3.1   | TopBar             | 低       | 低     | 低   | P2     |
| 3.2   | Sidebar            | 低       | 低     | 低   | P2     |
| 2.3   | usePromptFilter    | 低       | 低     | 低   | P2     |
| 4.1   | localStorage 整合  | 中       | 低     | 低   | P3     |
| 4.2   | consoleFilter      | 低       | 低     | 低   | P3     |

---

## 验收标准

### 代码质量

- [ ] App.jsx 行数 < 300
- [ ] 单个文件行数 < 500
- [ ] 每个 store 职责单一
- [ ] 每个 hook 职责单一

### 功能完整性

- [ ] 所有现有功能正常工作
- [ ] 无 console 错误
- [ ] localStorage 数据兼容

### 性能

- [ ] 首次渲染时间无明显增加
- [ ] 交互响应无明显延迟

### 测试

- [ ] 核心 hooks 单元测试覆盖
- [ ] 核心 stores 单元测试覆盖

---

## 风险与缓解

| 风险                 | 可能性 | 影响 | 缓解措施             |
| -------------------- | ------ | ---- | -------------------- |
| 状态迁移导致功能回归 | 中     | 高   | 逐步迁移，每步验证   |
| 循环依赖             | 低     | 中   | 严格遵循依赖方向     |
| 性能下降             | 低     | 中   | 性能监控，必要时回滚 |
| localStorage 兼容性  | 中     | 中   | 提供迁移脚本         |

---

## 附录：当前 App.jsx 结构详细映射

### useState 完整列表 (~50个)

| 变量名                             | 行号 | 迁移目标         |
| ---------------------------------- | ---- | ---------------- |
| apiConfigs                         | 252  | apiConfigStore   |
| isEditingProjectName               | 341  | uiStateStore     |
| progressState                      | 344  | uiStateStore     |
| lightboxItem                       | 352  | uiStateStore     |
| promptLibrary                      | 354  | projectStore     |
| promptLibraryForm                  | 383  | uiStateStore     |
| promptLibraryCollapsed             | 384  | uiStateStore     |
| promptLibraryEditorOpen            | 385  | uiStateStore     |
| isPanning                          | 393  | 保留（交互状态） |
| isDragging                         | 394  | 保留（交互状态） |
| dragNodeId                         | 395  | 保留（交互状态） |
| resizingNodeId                     | 396  | 保留（交互状态） |
| connectingSource                   | 397  | 保留（交互状态） |
| connectingTarget                   | 398  | 保留（交互状态） |
| connectingInputType                | 399  | 保留（交互状态） |
| mousePos                           | 400  | 保留（交互状态） |
| hoverTargetId                      | 401  | 保留（交互状态） |
| isMouseOverStoryboard              | 402  | 保留（交互状态） |
| isSelecting                        | 405  | 保留（交互状态） |
| selectionBox                       | 406  | 保留（交互状态） |
| selectionState                     | 407  | 保留（选中状态） |
| contextMenu                        | 429  | uiStateStore     |
| historyContextMenu                 | 430  | uiStateStore     |
| activeShot                         | 432  | uiStateStore     |
| frameContextMenu                   | 433  | uiStateStore     |
| previewContextMenu                 | 434  | uiStateStore     |
| inputImageContextMenu              | 435  | uiStateStore     |
| settingsOpen                       | 436  | uiStateStore     |
| charactersOpen                     | 437  | uiStateStore     |
| characterLibrary                   | 438  | characterStore   |
| createCharacterOpen                | 447  | characterStore   |
| createCharacterVideoSourceType     | 448  | characterStore   |
| createCharacterVideoUrl            | 449  | characterStore   |
| createCharacterSelectedTaskId      | 450  | characterStore   |
| createCharacterHistoryDropdownOpen | 451  | characterStore   |
| createCharacterStartSecond         | 452  | characterStore   |
| createCharacterEndSecond           | 453  | characterStore   |
| createCharacterEndpoint            | 454  | characterStore   |
| createCharacterSubmitting          | 455  | characterStore   |
| createCharacterVideoError          | 456  | characterStore   |
| characterReferenceBarExpanded      | 457  | uiStateStore     |
| batchModalOpen                     | 458  | uiStateStore     |
| activeTool                         | 459  | uiStateStore     |
| activeDropdown                     | 460  | uiStateStore     |
| apiTesting                         | 461  | apiConfigStore   |
| apiStatus                          | 462  | apiConfigStore   |
| nodeTimers                         | 464  | 保留（实时状态） |
| savedFolderHistory                 | 467  | projectStore     |
| selectionContextMenu               | 477  | uiStateStore     |
| localCacheServerConnected          | 480  | settingsStore    |
| localServerConfig                  | 484  | settingsStore    |
| isResizingChat                     | 1205 | 保留（交互状态） |

---

**文档版本**: 1.0
**创建日期**: 2026-01-30
**作者**: 项目记录
**状态**: 待评审
