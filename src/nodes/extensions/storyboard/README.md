# storyboard

## 目的

承载剧本拆解、分镜规划、角色/场景提取等工作流结构化节点。

## 建议包含的节点

- `ScriptBeatNode`
- `IntelligentEpisodeNode`
- `ExtractCharactersScenesNode`
- `DescriptionNode`
- `CreateEntityNode`
- `StoryboardNode`

## 使用方式

1. 从文本或小说输入开始
2. 进行剧情拆分与分集规划
3. 提取角色/场景
4. 继续交给生成节点或分镜节点处理

## 依赖

- 文本模型后端 API
- prompt 模板
- 节点类型与注册表

## 维护说明

- 这是最偏“结构化工作流”的扩展
- 适合集中管理 prompt 模板相关节点
