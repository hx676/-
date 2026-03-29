# grid

## 目的

承载九宫格、多图规划、参考图映射等矩阵化节点。

## 建议包含的节点

- `NineGridBoardNode`
- `NineGridGenerateNode`
- `NineGridReferenceMapNode`
- `NineGridSplitterNode`

## 使用方式

1. 构建九宫格规划
2. 配置参考图映射
3. 触发多图生成

## 依赖

- 文本/图片输入节点
- 生成扩展

## 维护说明

- 这是高度专用的子域，适合单独维护
