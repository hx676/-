# Feature State 切分清单与目录规划（2026-02-01）

> 目标: 将 usePAICanvasAppState 拆分为多个功能域 Feature State，并由组合层统一对外输出稳定 props/动作。

---

## 1. 切分原则

- 单一职责：每个 Feature State 只处理本域的状态编排与动作聚合
- 稳定契约：对外仅暴露 props/动作接口，内部 store 细节不外泄
- 组合层唯一出口：UI 只依赖组合层输出

---

## 2. Feature State 清单

### 2.1 CanvasFeatureState

- 负责: 画布视图、选择、拖拽、连接线、ContextMenu 触发
- 依赖: graph readModel/selection, canvasStore, uiStateStore
- 输出: canvasAreaProps, connectionLayerProps, selectionBox

### 2.2 GenerationFeatureState

- 负责: 生成入口、轮询、预览回填、history 更新
- 依赖: taskLifecycle, previewSync, historyStore
- 输出: generationActions, pollingHandlers, historyProps

### 2.3 MediaFeatureState

- 负责: 视频分析、关键帧提取、提示词生成
- 依赖: media analysis actions, nodesStore
- 输出: mediaActions, videoAnalysisProps

### 2.4 StoryboardFeatureState

- 负责: 分镜创建、回填、shot 更新
- 依赖: storyboard actions, uiStateStore
- 输出: storyboardProps, shotActions

### 2.5 ProjectFeatureState

- 负责: 保存/导入/缓存/项目元信息
- 依赖: projectStore, localServer services
- 输出: projectActions, projectMetaProps

---

## 3. 目录规划（建议）

```
src/
  features/
    canvas/
      useCanvasFeatureState.ts
      types.ts
    generation/
      useGenerationFeatureState.ts
      types.ts
    media/
      useMediaFeatureState.ts
      types.ts
    storyboard/
      useStoryboardFeatureState.ts
      types.ts
    project/
      useProjectFeatureState.ts
      types.ts
    index.ts           # 组合层聚合
```

---

## 4. 组合层输出

- 组合层聚合上述 feature state，形成稳定输出:
  - `PAICanvasAppState` (视图 props + actions)
  - 禁止跨域写入

---

## 5. 验收点

- usePAICanvasAppState 行数 < 600
- 每个 Feature State 可独立测试
- UI 仅依赖组合层输出
