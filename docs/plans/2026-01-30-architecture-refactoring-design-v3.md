# PAICanvas 架构重构执行计划 v3（专家版·内联整合）

> 日期: 2026-01-30  
> 读者: 你自己（直接执行用）  
> 目标: 看完即可开始执行，不需要再做二次拆解

---

## 0. 快速执行摘要（先读这一段）

- **优先顺序**：先 Generation pipeline → Graph selection → NodeRuntime → AppContainer 精简
- **第一天要做的事**：建立基线 + 关键流程用例（Phase 0）
- **真正的核心产出**：TaskLifecycle / PreviewSync / GraphReadModel
- **危险区**：生成链路回归、selection 双源、Context 重渲染
- **完成标志**：AppContainer < 200 行、NodeRenderer props < 20、生成链路单一入口
- **后续扩展**：测试体系 / CI / 构建流程 / TS 全量迁移（Phase 7-9）

---

## 1. 背景与痛点（v2 + v3 合并）

- `AppContainer.jsx` 过大（> 4k 行），跨域写操作混杂
- 生成链路分散（start → poll → history → preview → storyboard）
- NodeRenderer props 爆炸，变更风险高
- Graph selection 状态重复（local + store）
- 迁 TS 无稳定边界

关键跨域热点（v2 补充）：

- `updatePreviewFromTask`（History ↔ Nodes ↔ Storyboard ↔ Preview）
- `generateSingleShot`（Storyboard → Generation Pipeline）
- `createStoryboardFromAnalysisResult`（Media → Graph）

隐含域补充：

- **Project IO**（保存/导入/导出）
- **Media Analysis**（视频拆解/关键帧/AI 导演）
- **Infra & Cache**（本地缓存服务、缩略图策略）

---

## 2. 目标与非目标（v2 + v3 合并）

**目标**

- 建立跨域契约层（Domain Contracts / Application Services）
- 生成链路集中化（TaskLifecycle）
- Graph 逻辑收敛（selection + read model）
- NodeRenderer props 收敛
- AppContainer 精简为组合层
- 建立测试/CI/构建/TS 全迁路径
- **工程化完整性**：补齐测试体系 / CI / 构建流程 / TS 全量迁移

**非目标**

- 不做 UI/交互风格重设计
- 不修改外部 API 或本地服务协议
- 不一次性全量 TS 迁移（需在 Phase 9 执行）

---

## 3. 成功标准（量化指标）

- AppContainer < 200 行
- NodeRenderer props < 20
- 生成链路唯一入口（TaskLifecycle）
- selection 状态仅有单一来源
- 基线对比无重大性能回退
- CI 可运行（lint/test/build）

---

## 4. 现状架构概览（简图）

```
UI (AppContainer)  ─┐
Nodes/History/Gen ─┼──> Cross-domain writes (混杂)
Stores + Hooks     ─┘
```

问题：缺少 domain boundary & contract，导致每个变化都是“全局改动”。

---

## 5. 目标架构（简图）

```
UI Components
   │
   ▼
Application Services (TaskLifecycle / PreviewSync / GraphActions)
   │
   ▼
Domain Core (Graph / Generation / Media / Storyboard)
   │
   ▼
Adapters (AI Providers / Local Server / Storage)
```

---

## 6. 架构原则（执行时的红线）

1. **跨域写操作只走契约层**
2. **Context 只放 actions，不放 data**
3. **selection 仅有单一来源**
4. **每阶段可回滚**

---

## 7. 架构原则补充（v2 原则内联）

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

## 8. 功能域划分（v2 全量保留）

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

## 9. 目录结构设计（域优先 + TS 友好）

### 9.1 目标结构（建议）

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

### 9.2 过渡方案（降低一次性重构风险）

保留现有 `hooks/` 和 `stores/`，新增 `domains/`，逐步迁移：

```
src/domains/
  generation/
    taskLifecycle.js
    pollingAdapter.js
```

---

## 10. Store 与 State 设计（v2 全量保留）

### 10.1 引入 selectors 层

- selectors 负责数据聚合
- components 不直接订阅零散字段

### 10.2 选择状态统一

`selection` 统一到 Graph Domain。  
若使用 Set，需要自定义序列化，避免 persist 崩溃。

### 10.3 表单状态下沉

将角色创建表单、UI 对话框等移出 store，保留持久化字段。

---

## 11. Domain Contract / Application Service（v2 全量保留）

### 11.1 Graph ReadModel

- getConnectedInputImages
- getConnectedVideoInputNode
- getAdjacentNodes

### 11.2 Task Lifecycle

```
startGeneration → poll → history update → preview sync
```

### 11.3 Preview Sync

- 生成结果 → 预览节点
- 生成结果 → 分镜 shot 回填

---

## 12. 工作流与阶段计划（可执行）

### Phase 0 — Baseline & Guardrails（必做）

- [ ] 0.1 记录关键流程基线（生成/轮询/回填/保存/导入/分镜）
- [ ] 0.2 记录性能基线（渲染次数、关键耗时）
- [ ] 0.3 建立回归用例清单（后续每阶段必须跑）

**验收**：基线与用例清单齐全  
**回滚点**：无基线不进入 Phase 1

---

### Phase 1 — Domain Types & Contracts

- [ ] 1.1 定义核心模型（Node/Connection/HistoryItem/Task/Shot）
- [ ] 1.2 定义契约接口（TaskLifecycle / PreviewSync / GraphReadModel）

**验收**：跨域写操作有明确归属  
**回滚点**：UI 仍直接写多域 → 不进入 Phase 2

---

### Phase 2 — Graph Domain

- [ ] 2.1 统一 selection 状态来源
- [ ] 2.2 聚合 connections / adjacent / input 查询为 ReadModel

**验收**：selection 只有一个来源  
**回滚点**：出现 selection 不一致

---

### Phase 3 — Generation Pipeline（最高优先级）

- [ ] 3.1 抽离 TaskLifecycle（start → poll → history → preview）
- [ ] 3.2 将 updatePreviewFromTask 迁入 PreviewSync
- [ ] 3.3 useGeneration/usePolling 变为 domain service 调用

**验收**：生成链路有单一入口  
**回滚点**：生成流程回归

---

### Phase 4 — Media & Storyboard

- [ ] 4.1 聚合视频拆解与分镜生成逻辑
- [ ] 4.2 统一分镜回填路径

**验收**：Storyboard 由契约入口驱动  
**回滚点**：分镜生成/回填失效

---

### Phase 5 — NodeRuntime / NodeRenderer 收敛

- [ ] 5.1 定义 NodeRuntime API（UI 最小接口）
- [ ] 5.2 NodeRenderer props 收敛到 < 20

**验收**：NodeRenderer 依赖显著下降  
**回滚点**：渲染错误 / props 再次膨胀

---

### Phase 6 — AppContainer 精简

- [ ] 6.1 AppContainer 只保留 Provider + Layout
- [ ] 6.2 清除跨域逻辑残留

**验收**：AppContainer < 200 行  
**回滚点**：仍是跨域逻辑中心

---

### Phase 7 — 测试体系 / CI

- [ ] 7.1 建立核心流程回归测试（最小集）
- [ ] 7.2 配置 CI（lint/test/build）
- [ ] 7.3 建立性能基线对比门禁

**验收**：CI 稳定可运行  
**回滚点**：CI 无法稳定通过

---

### Phase 8 — 构建与发布流程优化

- [ ] 8.1 明确 build/preview 流程
- [ ] 8.2 构建产物质量检查（尺寸/告警）

---

### Phase 9 — TypeScript 全量迁移

- [ ] 9.1 stores / domains / hooks TS 化
- [ ] 9.2 UI 组件 TS 化
- [ ] 9.3 TS lint 与边界规则

**启动条件**：Phase 6 + Phase 7 已完成

---

## 13. 依赖顺序（不可跳）

Phase 0 → Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5 → Phase 6 → Phase 7 → Phase 8 → Phase 9

---

## 14. 执行指南（今天就能开始）

**Day 1**

- 完成 Phase 0
- 输出基线记录 + 用例清单

**Day 2-3**

- 完成 Phase 1（契约与模型草案）

**Day 4-6**

- Graph Domain（Phase 2） + Generation Pipeline（Phase 3）

**Day 7+**

- Phase 4 / Phase 5 / Phase 6

之后进入 Phase 7-9（工程化 + TS）

---

## 15. 风险与最优解补充

**最高收益的最优解**

- TaskLifecycle + PreviewSync（必做）
- Graph ReadModel + selection 单源
- NodeRuntime + NodeRenderer registry 化

**可选增强（收益高，但后置）**

- AssetStore（历史/节点只存 assetId）
- Node Registry 插件机制

---

## 16. 决策记录（记录关键选择）

- 选择“契约层”而非“直接拆文件”
- 选择“先结构稳定再 TS 全量迁移”
- 选择“生成链路优先”

---

## 17. 未决问题（专家已决）

**selection 收敛位置**  
收敛到 Graph/Nodes 领域 store（优先 `nodesStore`）。  
主存结构为 `selectedIds: string[]` 与 `activeId: string | null`，Set 仅作为派生缓存。

**TaskLifecycle 是否需要事件队列**  
暂不引入全局队列，采用“任务状态机 + 轻量并发控制”。  
只有当并发任务明显过多或 API 限流严格时才引入队列。

**NodeRuntime API 最小边界**  
仅暴露跨域动作，不暴露原始 state。目标 8–12 个动作：  
`addNode / updateNode / deleteNode / connect / disconnect / setSelection / startGeneration / cancelTask / applyPreview / updateShot`。

**AssetStore 是否引入**  
先做软准备（AssetRef 结构），暂不强制引入 AssetStore。  
当资源量或存储成本明显成为瓶颈时再进入 AssetStore 改造。

---

## 18. 验证方法（v2 全量保留）

1. 功能测试：核心流程用例不回归
2. 性能测试：对比重渲染次数
3. 结构审查：跨域依赖收敛
4. 构建验证：`npm run build` 成功

---

## 19. 可执行任务清单（按阶段与风险优先级，v2 全量保留）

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

## 20. 任务落点文件清单（v2 全量保留）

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

## 21. 阶段验收清单与回滚点（v2 全量保留）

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

## 22. TypeScript 迁移节奏表（v2 全量保留）

**节奏原则**：数据模型 → 逻辑 → UI  
**启动条件**：Phase 6 完成且 Phase 7 就绪（结构稳定 + CI 可运行）

### 22.1 迁移节奏（建议）

1. **TS-A：模型与 Store**
   - 目标：为 Node/History/Task/Shot 建类型
   - 推荐先从 `stores/*` 与 `domains/types/*` 开始

2. **TS-B：Domain Services / Hooks**
   - 目标：Generation / Graph / Media 逻辑层迁移
   - 与 Phase 3 / 4 同步推进

3. **TS-C：UI Components**
   - 目标：`NodeRenderer` 与核心节点组件迁移
   - 最后迁 AppContainer / App.jsx

### 22.2 升级闸门（避免过早切换）

- 未完成 Domain Types，不进入 TS-B
- 未完成 Domain Contracts，不迁 NodeRenderer
- 生成链路不稳定时，不迁 UI 层

---

## 23. 验证方法（v2 全量保留）

1. 功能测试：核心流程用例不回归
2. 性能测试：对比重渲染次数
3. 结构审查：跨域依赖收敛
4. 构建验证：`npm run build` 成功

---

## 24. 执行结果与验收结论（2026-01-31）

**变更影响汇总**

- Graph selection 单一来源、ReadModel/NodeRuntime 收敛
- Media Analysis/Storyboard 行为迁移到 domain actions
- NodeRenderer 以 nodeId + runtime/readModel 为入口
- AppShell/PAICanvasApp 逻辑继续下沉到 hooks，组合层更聚焦
- 增补 CI/构建脚本与回归清单记录
- Domain 核心模块逐步 TS 化

**验收结论**

- 功能回归清单 A-F 已执行并通过（详见回归记录）
- 架构边界与动作入口已收敛，具备后续迭代基础
- Lint/Test/Build 已执行通过（`npm run lint` / `npm test -- --run` / `npm run build`），仅提示 bundle > 500kB 警告
- 性能耗时基线未采集（API 服务商决定），渲染基线与门禁阈值已补齐；极端节点拖拽仍有卡顿，已记录为后续优化项
