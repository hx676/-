# 架构边界与模块规范

> 本文档描述目录边界、依赖方向与违规示例，用于降低误用成本。

## 目录职责

- `src/domains/`：纯业务规则/图算法/领域模型。禁止依赖 UI、store、浏览器 API。
- `src/features/`：功能编排层（组合 hooks/services/store 输出稳定契约）。
- `src/hooks/`：跨 feature 的 UI/交互 Hook（React 专用）。
- `src/components/`：纯展示组件，避免业务逻辑。
- `src/stores/`：全局 UI/会话状态，避免与图状态重复。
- `src/services/`：API 调用与本地连接器。
- `src/utils/`：无副作用工具函数。

## 依赖方向（允许）

- `components` → `hooks` / `features`（仅消费稳定契约）
- `features` → `domains` / `services` / `stores` / `utils`
- `hooks` → `features` / `services` / `utils`
- `domains` → `utils`（纯函数）

## 违规示例（禁止）

1) **domains 依赖 UI**
```ts
// ❌ 不允许：domains 直接 import 组件
import { FlowNode } from '../components/Nodes/FlowNode';
```

2) **components 直接操作 store 细节**
```ts
// ❌ 不允许：组件直接访问 store 内部实现
import { useNodesStore } from '../stores/nodesStore';
```

3) **features 跨域写入**
```ts
// ❌ 不允许：Canvas feature 直接写入 generation store
useGenerationStore.setState({ ... });
```

4) **stores 重复图状态**
```ts
// ❌ 不允许：在 store 中复制 React Flow 图状态
const nodes = useNodesStore((s) => s.nodes);
```

## 推荐模式

- UI 组件通过 `features`/`hooks` 获取稳定的 props 与动作
- 领域规则集中在 `domains`，保持纯函数
- 图状态统一由 React Flow 管理，其他模块只消费其输出
