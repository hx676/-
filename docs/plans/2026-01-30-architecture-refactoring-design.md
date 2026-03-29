# PAICanvas 架构重构设计方案（专家版 v2）

> 日期: 2026-01-30  
> 状态: 已更新（v2）  
> 目标: 将 4622 行的 AppContainer.jsx 重构为 < 200 行，并建立可持续演进的架构与 TS 迁移路径

---

## 0. 基线与护栏（必须先做）

1. **性能基线**  
   记录现状：渲染次数、关键路径耗时（生成/轮询/回填）、历史记录量级下的响应体验。
2. **关键流程用例**  
   最少覆盖：
   - 生成 → 轮询 → 历史 → 预览回填
   - 项目保存/导入/加载
   - 分镜分析 → 分镜节点生成
3. **回归护栏**  
   每个阶段完成后，以上流程均需可用（哪怕 UI 未优化）。

> 顶级团队先立护栏，再动结构。

---

## 1. 问题分析（补充真实结构性痛点）

### 1.1 AppContainer.jsx 不是“大文件”，而是“跨域耦合中心”

- **跨域契约缺失**：生成、历史、预览回填、分镜等都在同一层操作
- **依赖爆炸**：`NodeRenderer` props 横跨 Graph/Generation/History/Chat/Characters
- **关键跨域热点**：
  - `updatePreviewFromTask`（History ↔ Nodes ↔ Storyboard ↔ Preview）
  - `generateSingleShot`（Storyboard → Generation Pipeline）
  - `createStoryboardFromAnalysisResult`（Media → Graph）

### 1.2 隐含域未单独建模

除原有 7 域外，实际已存在但未显式化的域：

- **Project IO**（保存/导入/导出）
- **Media Analysis**（视频拆解/关键帧/AI 导演）
- **Infra & Cache**（本地缓存服务、缩略图策略）

---

## 2. 设计目标（增加“结构稳定”与 TS 对齐）

1. **可维护性**：跨域契约明确，逻辑可定位
2. **性能**：降低不必要重渲染与重计算
3. **协作**：职责域明确，减少冲突
4. **可迁移性**：为 TypeScript 迁移铺路
5. **结构稳定**：避免 Context 成为新的“上帝层”
6. **工程化完整性**：补齐测试体系 / CI / 构建流程 / TS 全量迁移

---

## 3. 架构原则（新增：契约层与编排层）

1. **Context 只提供稳定 actions**  
   数据订阅必须通过 selectors（Zustand）

2. **跨域写操作集中化**  
   引入 Domain Contract / Application Service 层：
   - Graph ReadModel（只读查询）
   - Graph Actions（变更）
   - Task Lifecycle（生成/轮询/历史/回填）
   - Preview Sync（历史回填 → 预览/分镜）

3. **域内自治，域间契约化**

---

## 4. 功能域划分（补充隐含域）

| 功能域             | 职责                       |
| ------------------ | -------------------------- |
| Canvas             | 视口、交互、选择、连接线   |
| Graph              | 节点结构、连接、布局、选择 |
| Generation         | 图像/视频生成、轮询        |
| History            | 历史记录、缩略图策略       |
| Chat               | 聊天面板、消息发送         |
| Characters         | 角色库、创建角色           |
| Storyboard         | 分镜表、Shot 管理          |
| **Media Analysis** | 视频拆解、关键帧、AI 导演  |
| **Project IO**     | 保存、导入、导出           |
| **Infra & Cache**  | 本地缓存服务、缩略图服务   |

---

## 5. 目录结构设计（域优先 + TS 友好）

### 5.1 目标结构（建议）

```
src/
  domains/
    graph/
    generation/
    history/
    storyboard/
    media/
    project/
    chat/
    characters/
    infra/
  components/    # 纯 UI 组件
  services/      # 外部 API 适配层
  stores/        # Zustand store（逐步迁移到 domain 内）
```

### 5.2 过渡方案（降低一次性重构风险）

保留现有 `hooks/` 和 `stores/`，新增 `domains/`，逐步迁移：

```
src/domains/
  generation/
    taskLifecycle.js
    pollingAdapter.js
```

---

## 6. Store 与 State 设计（修订）

### 6.1 引入 selectors 层（保留方案）

保留原方案，但补充规则：

- selectors 负责数据聚合
- components 不直接订阅零散字段

### 6.2 选择状态统一

`selection` 统一到 Graph Domain。  
若使用 Set，需要自定义序列化，避免 persist 崩溃。

### 6.3 表单状态下沉

将角色创建表单、UI 对话框等移出 store，保留持久化字段。

---

## 7. Domain Contract / Application Service（新增章节）

### 7.1 Graph ReadModel

统一查询接口（替代 `useNodeConnections` 内部散乱逻辑）：

- getConnectedInputImages
- getConnectedVideoInputNode
- getAdjacentNodes

### 7.2 Task Lifecycle

统一生成任务生命周期：

```
startGeneration → poll → history update → preview sync
```

### 7.3 Preview Sync（跨域中枢）

统一处理：

- 生成结果 → 预览节点
- 生成结果 → 分镜 shot 回填

---

## 8. 重构路径（重排阶段）

### Phase 0: Baseline & Guardrails

- 性能基线、回归用例

### Phase 1: Domain Types & Contracts

- 先定义 Node/History/Task/Shot 类型（为 TS 迁移铺路）

### Phase 2: Graph Domain

- selection 统一
- 连接/相邻节点查询聚合

### Phase 3: Generation Pipeline

- `useGeneration + usePolling` 下沉为 domain service
- `updatePreviewFromTask` 独立成 Preview Sync

### Phase 4: Media & Storyboard

- 视频拆解/分镜生成逻辑聚合

### Phase 5: NodeRenderer 收敛

- props 收敛到 Node Runtime API

### Phase 6: AppContainer 精简

- 最终仅作为组合层

### Phase 7: 测试体系与质量门禁（新增）

- 建立最小可执行回归测试（核心流程）
- 引入基础 CI（lint/test/build）
- 建立性能基线对比与失败门禁

### Phase 8: 构建与发布流程优化（新增）

- 规范化 build/preview 流程
- 引入产物检查与构建告警清单

### Phase 9: TypeScript 全量迁移（新增）

- 完整迁移 stores / domains / hooks / UI 组件
- 建立 TS 类型边界与 lint 规则

---

## 9. TypeScript 迁移策略（新增章节）

**迁移顺序：数据模型 → 逻辑 → UI**

- Phase A：Domain Types + Stores
- Phase B：Hooks/Services
- Phase C：UI Components

可先使用 JSDoc + `@ts-check` 过渡。

**升级至全量迁移的条件（新增）**：

- Phase 6 完成（AppContainer 已精简）
- 生成链路与 Graph 逻辑稳定
- 测试基线与基础 CI 已可运行

---

## 10. 风险与缓解（补充）

| 风险                     | 缓解                                |
| ------------------------ | ----------------------------------- |
| Context 导致重渲染扩散   | Context 仅 actions，数据走 selector |
| Set 无法持久化           | 使用 array 或自定义序列化           |
| 生成链路回归             | 独立 Task Lifecycle，独立测试       |
| Storyboard 与 Graph 耦合 | 通过 Preview Sync 解耦              |

---

## 11. 验证方法

1. 功能测试：核心流程用例不回归
2. 性能测试：对比重渲染次数
3. 结构审查：跨域依赖收敛
4. 构建验证：`npm run build` 成功

---

## 12. 可执行任务清单（按阶段与风险优先级）

**优先级说明**

- P0：高风险/高价值，必须先做
- P1：主线任务
- P2：可延后优化

### Phase 0 — Baseline & Guardrails

- P0 / T0.1：建立性能基线（关键流程耗时 + 重渲染次数）  
  输出：基线记录（含环境说明、样本规模）  
  验证：有可复现对比

- P0 / T0.2：建立关键流程用例清单（生成/轮询/回填/保存/导入/分镜）  
  输出：可执行用例列表  
  验证：每个阶段结束后均可手动跑通

### Phase 1 — Domain Types & Contracts

- P0 / T1.1：定义核心领域模型（Node/Connection/HistoryItem/Task/Shot）  
  输出：领域模型草案（结构 + 关键字段）  
  验证：所有跨域函数引用统一的模型概念

- P0 / T1.2：定义跨域契约（TaskLifecycle / PreviewSync / Graph ReadModel）  
  输出：契约接口草案（入参/出参/副作用）  
  验证：跨域写操作均能归属到契约

### Phase 2 — Graph Domain

- P1 / T2.1：统一 selection 状态（消除 store + local 重复）  
  输出：单一 selection 来源策略  
  验证：单选/多选行为一致，无重复状态源

- P1 / T2.2：Graph ReadModel 聚合查询  
  输出：查询入口替代散落逻辑（连接、相邻、输入图）  
  验证：`useNodeConnections` 类逻辑从组件层消失

### Phase 3 — Generation Pipeline

- P0 / T3.1：抽离 Task Lifecycle（start → poll → history → preview）  
  输出：独立生命周期接口  
  验证：`updatePreviewFromTask` 不再散落于 UI 层

- P1 / T3.2：Polling 与 Generation 归并为 domain service  
  输出：集中式生成入口  
  验证：调用点减少，参数收敛

### Phase 4 — Media & Storyboard

- P1 / T4.1：视频拆解/分镜生成逻辑聚合  
  输出：Media Analysis 入口  
  验证：Storyboards 仅通过契约创建

- P2 / T4.2：Storyboards 生成→回填路径标准化  
  输出：shot 更新路径统一  
  验证：回填逻辑不再跨域散落

### Phase 5 — NodeRenderer 收敛

- P1 / T5.1：定义 NodeRuntime API（对 UI 暴露的最小接口）  
  输出：组件 props 收敛策略  
  验证：NodeRenderer props < 20

### Phase 6 — AppContainer 精简

- P1 / T6.1：AppContainer 仅保留组合层  
  输出：< 200 行（只含 Provider + Layout 组合）  
  验证：不直接调用 domain 细节

### Phase 7 — 测试体系与质量门禁

- P1 / T7.1：建立核心流程的最小回归测试（生成/轮询/回填/保存/导入/分镜）  
  输出：可执行回归用例  
  验证：CI 中可运行且稳定

- P1 / T7.2：配置基础 CI（lint/test/build）并设定失败门禁  
  输出：CI 通过/失败门禁  
  验证：失败时阻断合入

- P2 / T7.3：建立性能基线对比与门禁阈值  
  输出：基线对比脚本或流程  
  验证：性能退化可被发现

### Phase 8 — 构建与发布流程优化

- P2 / T8.1：明确 build/preview 标准流程与输出检查清单  
  输出：构建流程文档与检查项  
  验证：构建过程可复现

- P2 / T8.2：添加构建产物质量检查（尺寸/警告/依赖完整性）  
  输出：构建质量检查结果  
  验证：高优先级告警可阻断发布

### Phase 9 — TypeScript 全量迁移

- P1 / T9.1：完成 stores / domains / hooks 的 TS 迁移与类型收敛  
  输出：类型定义齐全  
  验证：类型检查通过

- P1 / T9.2：迁移 UI 组件（含 NodeRenderer）  
  输出：UI 层 TS 化  
  验证：渲染与交互不回归

- P2 / T9.3：配置 TS lint 规则与类型边界检查  
  输出：TS lint 规则与边界约束  
  验证：违规可被 CI 捕获

---

## 13. 任务落点文件清单（建议）

> 说明：此清单用于“定位迁移点”，不等于立即改文件。  
> 扩展名可先用 `.js` + JSDoc，后续再切 `.ts/.tsx`。

### Phase 0 — Baseline & Guardrails

- 现有相关文件
  - `docs/plans/2026-01-30-architecture-refactoring-design.md`
- 建议新增（记录基线与用例）
  - `docs/plans/2026-01-30-architecture-refactoring-baseline.md`
  - `docs/plans/2026-01-30-architecture-refactoring-checklist.md`

### Phase 1 — Domain Types & Contracts

- 现有相关文件
  - `src/AppContainer.jsx`
  - `src/hooks/useGeneration.js`
  - `src/hooks/usePolling.js`
  - `src/hooks/useNodeConnections.js`
  - `src/stores/*`
- 建议新增（类型与契约）
  - `src/domains/types/graphTypes.(js|ts)`
  - `src/domains/types/taskTypes.(js|ts)`
  - `src/domains/contracts/taskLifecycle.(js|ts)`
  - `src/domains/contracts/previewSync.(js|ts)`
  - `src/domains/graph/readModel.(js|ts)`

### Phase 2 — Graph Domain

- 现有相关文件
  - `src/hooks/useNodeConnections.js`
  - `src/hooks/useCanvasInteraction.js`
  - `src/stores/nodesStore.js`
  - `src/AppContainer.jsx`（selection 逻辑）
  - `src/components/Canvas/ConnectionLayer.jsx`
- 建议新增/迁移
  - `src/domains/graph/actions.(js|ts)`
  - `src/domains/graph/selection.(js|ts)`
  - `src/domains/graph/layout.(js|ts)`

### Phase 3 — Generation Pipeline

- 现有相关文件
  - `src/hooks/useGeneration.js`
  - `src/hooks/usePolling.js`
  - `src/services/generation/*`
  - `src/AppContainer.jsx`（updatePreviewFromTask）
- 建议新增/迁移
  - `src/domains/generation/taskLifecycle.(js|ts)`
  - `src/domains/generation/pollingAdapter.(js|ts)`
  - `src/domains/generation/previewSync.(js|ts)`

### Phase 4 — Media & Storyboard

- 现有相关文件
  - `src/components/Nodes/VideoAnalyzeNode.jsx`
  - `src/components/Nodes/StoryboardNode.jsx`
  - `src/AppContainer.jsx`（handleAutoVideoAnalysis / createStoryboardFromAnalysisResult / generateSingleShot）
- 建议新增/迁移
  - `src/domains/media/analysis.(js|ts)`
  - `src/domains/storyboard/shots.(js|ts)`
  - `src/domains/storyboard/autoCreate.(js|ts)`

### Phase 5 — NodeRenderer 收敛

- 现有相关文件
  - `src/components/Nodes/NodeRenderer.jsx`
  - `src/components/Nodes/*`
- 建议新增/迁移
  - `src/domains/graph/nodeRuntime.(js|ts)`
  - `src/domains/graph/nodeActions.(js|ts)`

### Phase 6 — AppContainer 精简

- 现有相关文件
  - `src/AppContainer.jsx`
  - `src/App.jsx`
- 建议新增/迁移
  - `src/domains/app/providers.(js|ts)`（聚合 Providers 组合逻辑）

### Phase 7 — 测试体系与质量门禁

- 现有相关文件
  - `package.json`（scripts）
  - `src/test/*`
- 建议新增/迁移
  - `docs/plans/2026-01-30-architecture-refactoring-checklist.md`
  - `scripts/ci-check.(ps1|sh)`
  - `test/flows/*`（核心流程回归）

### Phase 8 — 构建与发布流程优化

- 现有相关文件
  - `package.json`（build/preview）
  - `vite.config.*`
- 建议新增/迁移
  - `docs/plans/build-release-checklist.md`
  - `scripts/build-verify.(ps1|sh)`

### Phase 9 — TypeScript 全量迁移

- 现有相关文件
  - `tsconfig.json`（如存在）
  - `src/*`
- 建议新增/迁移
  - `tsconfig.*`（若需分层）
  - `types/*`（公共类型定义）

---

## 14. 阶段验收清单与回滚点

### Phase 0 — Baseline & Guardrails

- 验收
  - 基线文档齐全，可复现
  - 关键流程用例可手动跑通
- 回滚点
  - 若无基线与用例记录，不进入 Phase 1

### Phase 1 — Domain Types & Contracts

- 验收
  - 核心模型字段统一（Node/History/Task/Shot）
  - 跨域调用均能对应契约
- 回滚点
  - 若跨域仍直接在 UI 层写入，暂停进入 Phase 2

### Phase 2 — Graph Domain

- 验收
  - selection 只有单一状态源
  - `useNodeConnections` 逻辑集中于 Graph ReadModel
- 回滚点
  - 若出现 selection 不一致（单选/多选冲突），撤回到 Phase 1

### Phase 3 — Generation Pipeline

- 验收
  - Task Lifecycle 独立入口
  - `updatePreviewFromTask` 不再散落
- 回滚点
  - 若生成 → 轮询 → 回填链路回归，恢复到 Phase 2

### Phase 4 — Media & Storyboard

- 验收
  - 视频拆解与分镜生成逻辑集中
  - 分镜回填路径唯一
- 回滚点
  - 若分镜生成回填失效，撤回该阶段改动

### Phase 5 — NodeRenderer 收敛

- 验收
  - NodeRenderer props < 20
  - UI 组件不再直接触达跨域状态
- 回滚点
  - 若渲染错误或 props 暴涨，保持旧结构

### Phase 6 — AppContainer 精简

- 验收
  - AppContainer < 200 行
  - 仅含 Provider 与布局组合
- 回滚点
  - 若发现跨域逻辑仍集中于 AppContainer，退回 Phase 5

### Phase 7 — 测试体系与质量门禁

- 验收
  - CI 可执行（lint/test/build）
  - 核心流程回归测试可运行
- 回滚点
  - 若测试或 CI 无法稳定运行，暂停进入 Phase 8

### Phase 8 — 构建与发布流程优化

- 验收
  - build/preview 流程规范化
  - 构建产物检查无高优先级问题
- 回滚点
  - 若构建流程不稳定，回退到 Phase 7

### Phase 9 — TypeScript 全量迁移

- 验收
  - 主要路径 TS 化完成
  - 类型检查通过
- 回滚点
  - 若类型系统阻塞核心开发，暂退回到 Phase 8

---

## 15. TypeScript 迁移节奏表（对齐重构）

**节奏原则**：数据模型 → 逻辑 → UI  
**启动条件**：Phase 6 完成且 Phase 7 就绪（结构稳定 + CI 可运行）

### 15.1 迁移节奏（建议）

1. **TS-A：模型与 Store**
   - 目标：为 Node/History/Task/Shot 建类型
   - 推荐先从 `stores/*` 与 `domains/types/*` 开始

2. **TS-B：Domain Services / Hooks**
   - 目标：Generation / Graph / Media 逻辑层迁移
   - 与 Phase 3 / 4 同步推进

3. **TS-C：UI Components**
   - 目标：`NodeRenderer` 与核心节点组件迁移
   - 最后迁 AppContainer / App.jsx

### 15.2 升级闸门（避免过早切换）

- 未完成 Domain Types，不进入 TS-B
- 未完成 Domain Contracts，不迁 NodeRenderer
- 生成链路不稳定时，不迁 UI 层

---

**v2 说明**：  
此版本将重构目标从“拆文件”升级为“建立跨域契约 + 明确域边界 + 兼容 TS 迁移”。  
若需要，我可以将 v2 拆成更细的执行任务清单。
