# 节点开发指南

> 本指南描述节点的注册、默认数据与渲染约定。后续模块化注册完成后请补充细节。

## 当前约定（现状）

- 节点类型与默认配置在 `src/domains/graph/nodeRegistry.ts` 统一维护
- 节点渲染入口由 `FlowNode` + `NodeRenderer` 负责
- 渲染映射在 `nodeRendererRegistry.tsx` 统一维护，`NodeRenderer` 仅负责分发
- 新增节点通常需要：
  1) 在 `nodeRegistry.ts` 注册 type/label/defaultSize/handles
  2) 新增节点组件文件（`src/components/Nodes/*`）
  3) 在 `nodeRendererRegistry.tsx` 注册渲染器

## 目标约定（模块化注册）

新增节点以注册表驱动为主：
1) 新增节点组件
2) 在 `nodeRendererRegistry.tsx` 注册映射
3) 若涉及默认数据/handles，同步更新 `nodeRegistry.ts`

## 节点开发流程（建议）

1. **定义 NodeType**  
   在 `src/domains/types/nodeTypes.ts` 中补充类型与 data 映射

2. **注册 NodeSpec**  
   在 `nodeRegistry.ts` 定义：
   - `type` / `label`
   - `defaultSize`
   - `handles`（含 input/output 与策略）
   - `createDefaultData`（如需要）

3. **实现节点组件**  
   在 `src/components/Nodes/` 创建组件，使用既有样式与交互模式

4. **接入渲染**  
   - 现状：在 `NodeRenderer.tsx` 添加映射
   - 目标：通过模块化注册完成接入

## 设计约束

- 节点 UI 避免直接访问 store 细节
- 业务逻辑优先放入 domains / feature hooks
- Node data 使用类型映射，避免 any
