# generation

## 目的

承载图片/视频生成相关节点，是面向生成式任务的核心扩展。

## 建议包含的节点

- `GenerateImageNode`
- `GenerateVideoNode`
- `GenNode`
- `AssetBatchGenerateNode`
- `GrsaiImageNode`

## 使用方式

1. 接入文本/图片/视频输入
2. 配置模型、比例、尺寸等参数
3. 触发生成任务
4. 结果继续流向预览、保存或下游节点

## 依赖

- 后端任务创建/轮询 API
- 节点注册表
- 画布图状态

## 维护说明

- provider-specific UI 可以先留在该扩展，但执行路径必须走统一后端 API
- 新增生成节点时，优先落到这里
