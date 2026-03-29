# media

## 目的

承载媒体分析、素材拆分、媒体辅助处理相关节点。

## 建议包含的节点

- `VideoAnalyzeNode`
- `AssetSplitterNode`
- `EpisodeSplitterNode`
- `ImageCompareNode`

## 使用方式

1. 输入视频/图片素材
2. 进行分析、拆分、比对或辅助处理
3. 将结果送入 storyboard 或 generation 扩展

## 依赖

- 后端媒体分析 API
- 图像/视频辅助工具

## 维护说明

- 只放媒体处理类节点
- 不放保存、provider 配置或画布基础节点
