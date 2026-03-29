# core

## 目的

承载节点系统的基础输入/输出与通用画布交互节点。

## 建议包含的节点

- `TextNode`
- `InputImageNode`
- `VideoInputNode`
- `PreviewNode`
- `LocalSaveNode`
- `FlowNode`

## 使用方式

这些节点通常作为工作流入口、出口或中间观察点使用：

1. 使用输入节点提供文本、图片或视频
2. 使用预览节点观察中间结果
3. 使用保存/下载节点导出最终结果

## 依赖

- React Flow 画布上下文
- 节点注册表
- 节点基础类型

## 维护说明

- 这里放“通用节点”，不要放特定 provider 节点
- 与 provider 绑定的执行逻辑不应放在此扩展内
