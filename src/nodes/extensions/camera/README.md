# camera

## 目的

承载镜头运动与相机控制相关节点和辅助组件。

## 建议包含的节点/组件

- `CameraNode`
- `CameraMovementBar`
- `CameraMovementPopup`

## 使用方式

1. 在视频或分镜工作流中插入镜头控制节点
2. 调整 camera movement 参数
3. 将结果传递给视频生成节点

## 依赖

- 视频生成工作流
- 节点注册表与节点类型

## 维护说明

- 镜头控制应集中维护，不要分散在 generation 或 storyboard 中
