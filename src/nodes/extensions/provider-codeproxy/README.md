# provider-codeproxy

## 目的

承载 CodeProxy 相关的专用节点与兼容 UI。

## 建议包含的节点

- `CodeProxyChatNode`

## 使用方式

1. 在工作流中接入 CodeProxy 风格的文本节点
2. 实际执行应由后端文本接口统一代理

## 依赖

- 后端文本 API
- 节点注册表

## 维护说明

- 这是 provider 专用扩展
- 后续若完全去 provider 特化，可考虑继续收敛
