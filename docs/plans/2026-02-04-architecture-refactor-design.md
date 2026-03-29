# PAICANVAS-V1 架构重构实施计划（修订版）

> 原始计划：2026-02-04  
> 修订日期：2026-02-04  
> 重构路径：渐进式修订（R 路径）  
> 状态：待执行（已对齐现状）

---

## 一、现状校准（已完成/已有基础）

### 1.1 已完成（基于现有代码与归档任务）

- 平台升级：React 19 + Tailwind 4 + @xyflow/react
- React Flow 作为图状态 source of truth（nodes/edges/viewport/selection）
- Node Registry / handle 规则 / 默认尺寸与数据
- FlowCanvas + FlowNode 接入
- Graph Read Model 迁移
- 关键回归与性能基线文档已归档整理

### 1.2 仍然存在的核心问题

- 入口链 4 层空壳转发（`App.tsx → AppContainer → PAICanvasApp → PAICanvasAppContainer`）
- 大型 Hooks 过度膨胀（`useProjectIO.ts` / `usePolling.ts` / `useContextMenuActions.ts` / `useKeyboardShortcuts.ts`）
- `features / hooks / domains` 边界规则缺失，职责不稳
- 节点渲染集中在 `NodeRenderer.tsx`，新增节点仍需改中心文件
- store 与 React Flow 状态重复（`nodesStore` / `canvasStore` 仍存在）

---

## 二、修订后的目标与原则

### 2.1 核心目标

- 降低维护成本（拆大文件、明边界、减少重复状态）
- 保留现有可用架构，不做大规模迁移
- 提升节点扩展效率与 UI 迭代速度

### 2.2 非目标

- 不进行“一次性目录大迁移”
- 不删除 `domains/`（保留纯业务逻辑层）
- 不强制把所有类型合并到 `shared/`（避免重复体系）

### 2.3 边界原则（强约束）

- `domains/`：纯业务/图算法/规则，禁止 UI 与 store 依赖
- `features/`：功能编排与状态整合（hooks + services + store orchestration）
- `hooks/`：跨 feature 的 UI/交互 Hook（React 专用）
- `components/`：纯展示，尽量无业务
- `stores/`：全局 UI/会话状态；避免与 React Flow 重复
- `services/`：API 调用与本地连接器
- `utils/`：无副作用工具

> 规则将写入 `ARCHITECTURE.md`，并附带“违规示例”以降低误用成本。

---

## 三、实施阶段（修订版）

### 阶段 0：文档与基线对齐（低风险）

**目标**：消除认知偏差，确保后续重构有可验证基线

- 0.1 更新 `project.md` / README 与现状一致（React 19 + React Flow）
- 0.2 新增 `ARCHITECTURE.md`：边界与模块职责说明（包含违规示例）
- 0.3 输出“核心功能清单 + E2E 覆盖表”，单独为 `docs/CORE_FEATURES.md`

**验收标准**：
- 文档一致
- 构建/测试通过

---

### 阶段 1：入口链收敛（低风险）

**目标**：去除空壳转发，保留必要容器

- 1.1 将入口链缩为 1~2 层（例如 `App.tsx` → `PAICanvasAppContainer`）
- 1.2 保持 View/Container 模式，但禁止空壳

**验收标准**：
- 入口链 <= 2 层
- 行为一致，E2E 通过

---

### 阶段 2：拆分大型 Hooks（高收益）

**目标**：降低单文件复杂度

- 2.1 `useProjectIO` 拆分为 Import / Export / AutoSave
- 2.2 `usePolling` 拆为 provider-specific hooks + core
- 2.3 `useContextMenuActions` 按菜单类型拆分
- 2.4 `useKeyboardShortcuts` 按功能组拆分

**验收标准**：
- 单 hook <= 300 行
- 功能无回归，E2E 通过

---

### 阶段 3：节点模块化（中风险）

**目标**：减少 `NodeRenderer` 中央改动点

- 3.1 引入“节点模块”结构（每节点导出 renderer + spec）
- 3.2 将 `NodeRenderer` 变为注册表驱动（无硬编码 switch）
- 3.3 更新节点开发文档为 `docs/guides/NODE_DEVELOPMENT.md`

**验收标准**：
- 新增节点只需 1 个模块 + 注册
- 现有节点完整迁移，行为一致

---

### 阶段 4：状态源清理（中风险）

**目标**：消除重复 source of truth

- 4.1 评估并逐步停用 `nodesStore` / `canvasStore`（仅保留必要 UI 状态）
- 4.2 保留的 store 使用 selector 优化与明确边界
- 4.3 `immer` 仅在复杂嵌套更新中引入（非全量）

**验收标准**：
- 状态来源清晰，重复状态减少
- 回归测试通过

---

### 阶段 5：边界治理与增量迁移（中风险）

**目标**：让目录结构“规则化”而非“搬迁化”

- 5.1 建立 feature 导出入口 `index.ts`
- 5.2 渐进式将功能逻辑移入对应 feature（不强制一次性搬迁）
- 5.3 明确 domains 纯函数层与 feature orchestration 的接口

**验收标准**：
- 跨层依赖减少
- 边界文档被遵守

---

## 四、风险控制与验证

- 保留阶段性回滚点
- 每阶段完成后执行：
  - `npm run build`
  - `npm run lint`
  - `npm run test` / `npm run e2e`（按功能清单）
- 阶段失败标准：核心功能清单有回归

---

## 五、修订版工作量估算

| 阶段 | 复杂度 | 说明 |
|------|--------|------|
| 阶段 0 | 低 | 文档与基线 |
| 阶段 1 | 低 | 入口链收敛 |
| 阶段 2 | 高 | hooks 拆分 |
| 阶段 3 | 中 | 节点模块化 |
| 阶段 4 | 中 | 状态源清理 |
| 阶段 5 | 中 | 边界治理 |

---

## 六、交付物（修订版）

- `ARCHITECTURE.md`（边界与目录规范，含违规示例）
- `docs/CORE_FEATURES.md`（核心功能清单 + E2E 覆盖表）
- `docs/guides/NODE_DEVELOPMENT.md`（节点开发）
- 更新后的 E2E 覆盖与功能清单
- 代码库结构保持稳定、增量演进

---

## 七、重构前后对比（预期）

| 指标 | 重构前 | 重构后 |
|------|--------|--------|
| 入口文件层级 | 4 层 | 1-2 层 |
| 最大 Hook 行数 | 1000+ 行 | ≤300 行 |
| 目录组织方式 | 现有分层+混用 | 分层清晰、有边界 |
| 添加新节点改动点 | 3-5 处 | 1-2 处 |
| 状态来源清晰度 | 重复 | 明确且单一 |

---

## 八、执行跟踪

| 阶段 | 状态 | 开始日期 | 完成日期 | 备注 |
|------|------|----------|----------|------|
| 阶段 0 | 待开始 | - | - | - |
| 阶段 1 | 待开始 | - | - | - |
| 阶段 2 | 待开始 | - | - | - |
| 阶段 3 | 待开始 | - | - | - |
| 阶段 4 | 待开始 | - | - | - |
| 阶段 5 | 待开始 | - | - | - |

---

**文档结束**
