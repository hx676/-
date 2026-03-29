# provider-grsai

## 目的

承载 GRSAI 相关的专用节点与兼容 UI。

## 建议包含的节点

- `GrsaiChatNode`
- `GrsaiImageNode`

## 使用方式

1. 在工作流中接入 GRSAI 风格的文本/图像节点
2. 由后端统一网关承接真正执行逻辑

## 依赖

- 后端网关
- 文本/图片生成 API

## 维护说明

- 这里可以保留 provider 专用 UI
- 但执行必须继续走统一后端路径
