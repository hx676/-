# 节点系统目录与维护指南

> 本文档描述当前节点系统的目录结构、职责边界、迁移状态、开发流程与后续清理规则。
>
> 目标：让节点系统像一个独立模块一样可理解、可维护、可扩展。

---

## 1. 背景

PAI Canvas 的无限画布已经演化出一个规模较大的“节点系统”。

一个节点并不只是一个 `.tsx` 组件，它通常同时涉及：

- 节点组件本体
- 节点 settings 类型
- 节点默认数据
- 节点注册信息
- 节点交互动作
- 节点基础 hook
- 节点渲染器与渲染上下文

如果这些文件分散在 `components/`、`domains/`、`hooks/`、`features/` 等多个位置，后续维护会持续变难：

- 新增节点时不知道文件该放哪里
- 修改节点默认值时要跨多个目录跳转
- 删除节点时容易漏清理
- 节点相关逻辑和通用业务逻辑边界不清

因此当前代码库已经开始把节点系统向统一目录 `src/nodes/` 收拢。

---

## 2. 当前目标结构

当前建议并正在推进的节点目录结构如下：

```text
src/
  nodes/
    components/
    registry/
    types/
    hooks/
    actions/
    utils/
    index.ts
```

### 2.1 各目录职责

#### `src/nodes/components/`

节点 UI 组件层。

这里放：

- 所有节点组件本体
- 节点渲染相关文件
- 节点内部只为当前节点服务的局部 UI 结构

不应放：

- 跨节点通用业务逻辑
- provider 请求实现
- 大型 feature 编排逻辑

当前已迁入的代表文件包括：

- `FlowNode.tsx`
- `TextNode.tsx`
- `GenerateImageNode.tsx`
- `GenerateVideoNode.tsx`
- `ScriptBeatNode.tsx`
- `IntelligentEpisodeNode.tsx`
- `nodeRendererRegistry.tsx`
- `nodeRendererTypes.ts`

#### `src/nodes/registry/`

节点注册层。

这里放：

- `NODE_REGISTRY`
- `getNodeSpec()`
- 节点默认数据生成逻辑
- 节点菜单配置、分类、显示名、默认尺寸、句柄定义

当前主文件：

- `src/nodes/registry/nodeRegistry.ts`

#### `src/nodes/types/`

节点类型层。

这里放：

- `NodeType`
- `NodeSettingsMap`
- 各节点 settings 类型
- 节点特有结构类型

当前主文件：

- `src/nodes/types/nodeTypes.ts`

#### `src/nodes/hooks/`

节点基础能力 hook。

这里放：

- 节点拖拽
- 节点连接关系
- 节点批量更新
- 只服务于节点系统的基础 hook

当前已迁入：

- `useNodeConnections.ts`
- `useNodeBatchUpdate.ts`
- `useNodeDrag.ts`

#### `src/nodes/actions/`

节点交互动作层。

这里放：

- 上下文菜单动作
- 节点右键菜单行为
- 预览 / 帧 / 历史 / 输入图等节点域动作

当前已迁入：

- `useContextMenuActions.ts`
- `useSelectionContextMenuActions.ts`
- `usePreviewContextMenuActions.ts`
- `useFrameContextMenuActions.ts`
- `useHistoryContextMenuActions.ts`
- `useInputImageContextMenuActions.ts`

#### `src/nodes/utils/`

节点通用工具层。

当前暂时为空目录，用于未来承接：

- 节点 label 工具
- 节点默认值合并工具
- 节点导入导出辅助工具
- 节点专属纯函数

---

## 3. 当前已完成的迁移状态

### 已完成

以下内容已经迁入 `src/nodes/` 并通过构建验证：

1. **节点组件层** 已迁入 `src/nodes/components/`
2. **节点类型层** 已迁入 `src/nodes/types/`
3. **节点注册层** 已迁入 `src/nodes/registry/`
4. **节点动作层** 已迁入 `src/nodes/actions/`
5. **节点基础 hooks** 已迁入 `src/nodes/hooks/`
6. 已建立统一出口：
   - `src/nodes/index.ts`
   - `src/nodes/components/index.ts`
   - `src/nodes/actions/index.ts`
   - `src/nodes/hooks/index.ts`
   - `src/nodes/types/index.ts`
   - `src/nodes/registry/index.ts`

### 已完成的内部统一

节点目录内部已经开始优先引用新路径，而不是旧壳路径：

- `src/nodes/components/*` 已开始直接引用 `../types` 与 `../registry`
- `FlowCanvas` / `useCanvasNodeActions` / `usePAICanvasAppState` 等核心入口已经开始直接引用 `src/nodes/*`

### 仍保留的兼容层

为了避免一次性大改造成大范围断裂，当前仍保留了少量兼容壳：

- `src/domains/types/nodeTypes.ts`
- `src/domains/graph/nodeRegistry.ts`
- 一些旧 `hooks/*` 路径的 re-export

这些兼容壳的目的不是长期保留，而是：

- 允许分批迁移
- 保证每批迁移都能 build
- 降低一次性改动风险

---

## 4. 新增节点时应该怎么放文件

以后新增一个节点，推荐按下面的方式落位。

### 4.1 必备落点

#### 组件

放到：

```text
src/nodes/components/MyNode.tsx
```

#### 节点 settings 类型

写到：

```text
src/nodes/types/nodeTypes.ts
```

#### 节点注册信息

写到：

```text
src/nodes/registry/nodeRegistry.ts
```

至少包含：

- `type`
- `label`
- `defaultSize`
- `handles`
- `createDefaultData`（如需要）

#### 渲染器接入

如果节点要出现在画布渲染中，则需要更新：

```text
src/nodes/components/nodeRendererRegistry.tsx
```

### 4.2 如有专属动作

如果节点有自己专属的行为逻辑，例如：

- 特殊右键动作
- 节点级菜单
- 局部交互 action

放到：

```text
src/nodes/actions/
```

### 4.3 如有通用基础 hook

如果这个能力是多个节点都会复用的，例如：

- 节点拖拽辅助
- 节点连接状态
- 节点批量更新

放到：

```text
src/nodes/hooks/
```

### 4.4 如有纯工具函数

如果是纯函数工具，例如：

- prompt 归一化
- 节点输出提取
- 默认值转换

放到：

```text
src/nodes/utils/
```

---

## 5. 不应该放进 `src/nodes/` 的东西

并不是所有“和节点有关”的文件都应该搬进 `src/nodes/`。

### 不应放入 `src/nodes/` 的典型内容

#### 1) 纯领域规则

例如：

- 图连接约束纯函数
- 与 UI 无关的业务模型
- 领域级文本拆解规则

这些仍应放在：

- `src/domains/`

#### 2) 跨 feature 编排逻辑

例如：

- generation feature 编排
- storyboard feature 编排
- project feature 状态组合

这些仍应放在：

- `src/features/`

#### 3) 全局 UI / 会话状态

例如：

- `uiStateStore`
- `historyStore`
- `settingsStore`

这些仍应放在：

- `src/stores/`

#### 4) API 调用与后端接口

例如：

- `src/api/*`
- `src/services/*`

节点组件可以消费这些接口，但不应把服务层直接塞进 `src/nodes/`。

---

## 6. 迁移中的原则

节点系统迁移不是一次搬完，而是持续迁移。迁移时必须遵守下面几个原则。

### 原则 1：先迁真实归属，再迁调用方

正确顺序：

1. 把真实文件移动到 `src/nodes/`
2. 保留旧路径 re-export 壳
3. 逐步把调用方改到新路径
4. 最后删除旧壳

不要反过来先删旧壳。

### 原则 2：每一批迁移后都必须 build

每次迁移都要做：

```bash
npm run build
```

只有 build 通过，这一批才算完成。

### 原则 3：优先迁移低风险文件

优先迁：

- 节点组件
- 节点类型
- 节点注册表
- 节点专属动作

谨慎迁：

- 跨 feature 的 hook
- 多模块复用的逻辑
- provider/service 层

### 原则 4：旧壳文件删除前必须确认“无人引用”

只有在 grep 证明已无人引用时，旧壳才可以删。

例如：

```bash
grep domains/types/nodeTypes
grep domains/graph/nodeRegistry
grep hooks/useContextMenuActions
```

---

## 7. 旧壳文件的处理策略

### 当前仍可能保留的壳文件类型

#### 类型壳

- `src/domains/types/nodeTypes.ts`

#### 注册表壳

- `src/domains/graph/nodeRegistry.ts`

#### hook/action 壳

- `src/hooks/useContextMenuActions.ts`
- `src/hooks/useSelectionContextMenuActions.ts`
- `src/hooks/usePreviewContextMenuActions.ts`
- `src/hooks/useFrameContextMenuActions.ts`
- `src/hooks/useHistoryContextMenuActions.ts`
- `src/hooks/useInputImageContextMenuActions.ts`

### 删除顺序建议

#### 第一阶段

先清使用方，把 import 改到：

- `src/nodes/types`
- `src/nodes/registry`
- `src/nodes/actions`
- `src/nodes/hooks`

#### 第二阶段

grep 确认无引用。

#### 第三阶段

再删壳文件。

### 注意

删除壳文件本身不是目标，**减少壳文件使用**才是目标。只有当新路径成为主路径后，删壳才安全。

---

## 8. 当前推荐的开发方式

在当前阶段，最推荐的开发方式是：

### 如果你要新增节点

直接在 `src/nodes/` 里新增，不要再往旧位置放。

### 如果你要改现有节点

优先改 `src/nodes/` 里的真实文件，不要改旧壳。

### 如果你看到旧路径引用

如果改动范围小，就顺手切到新路径。
如果改动范围大，就先保留，但不要新增新的旧路径引用。

一句话：

> **新增必须走新路径，旧路径只做兼容，不再扩散。**

---

## 9. 当前已经收拢到什么程度

当前节点系统已经具备以下主结构：

- `src/nodes/components/`
- `src/nodes/types/`
- `src/nodes/registry/`
- `src/nodes/actions/`
- `src/nodes/hooks/`
- `src/nodes/index.ts`

这意味着节点系统已经不再是“散落式组织”，而是开始具备一个真正独立子模块的结构。

从维护角度看，现在已经可以把 `src/nodes/` 当成：

> **画布节点系统的主开发入口。**

---

## 10. 推荐的后续路线

如果后续还要继续整理，建议按这个顺序推进：

### 第一步：继续把调用方改到 `src/nodes/*`

减少对旧壳的依赖。

### 第二步：清掉无人引用的旧壳

逐步删除：

- `domains/types/nodeTypes.ts`
- `domains/graph/nodeRegistry.ts`
- 旧 hooks re-export 壳

### 第三步：补一份节点新增模板

例如：

- 节点组件模板
- 节点注册模板
- 节点类型模板

这样后面团队新增节点会更规范。

---

## 11. 一句话维护规则

如果你只记住一句话，那就是：

> **与节点直接相关的组件、类型、注册、动作、基础 hook，都优先放在 `src/nodes/`；旧路径只做兼容，不再新增。**
