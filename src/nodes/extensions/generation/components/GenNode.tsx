import {
  ChevronRight,
  Eraser,
  ImagePlus,
  Link as LinkIcon,
  Play,
  Users,
  Video,
  Wand2,
  Camera,
} from 'lucide-react';
import React, { type DragEvent, useState, useEffect, useMemo, useRef } from 'react';
import {
  MJ_VERSIONS,
  VIDEO_RES_OPTIONS,
  getRatiosForModel,
  getResolutionsForModel,
} from '../../../../utils/resolution';
import { formatApiConfigLabel } from '../../../../utils/apiConfigLabel';
import { Handle, Position, useNodesData } from '@xyflow/react';
import { DELETED_MODEL_IDS } from '../../../../services/aiServices';
import type {
  GraphConnection,
  GraphNode,
  GraphNodeByType,
} from '../../../../domains/types/graphTypes';
import type { HistoryItem } from '../../../../domains/types/historyTypes';
import type { GenImageSettings, GenVideoSettings } from '../../../types';
import type { ApiConfig } from '../../../../stores/apiConfigStore';
import type { CharacterLibraryItem } from '../../../../stores/characterStore';
import type { PromptLibraryForm, PromptLibraryItem } from '../../../../stores/projectStore';
import type { ActiveDropdownState } from '../../../../stores/uiStateStore';
import { getNodeSpec } from '../../../registry';
import {
  applyConnectionOrder,
  removeConnectionWithOrder,
} from '../../../../domains/graph/connectionUtils';
import {
  RichPromptEditor,
  type RichPromptEditorRef,
} from '../../../../components/Common/RichPromptEditor';
import { CameraMovementBar } from '../../../extensions/camera/components/CameraMovementBar';

import { useModelUsageStore, sortModelsByUsage } from '../../../../stores/modelUsageStore';

type Updater<T> = T | ((prev: T) => T);
type NodeAction = (...args: unknown[]) => void;

type GenNodeProps = {
  // ... existing props ...
  node: GraphNodeByType<'gen-image' | 'gen-video'>;
  theme: string;
  connectedImages: string[];
  apiConfigs: ApiConfig[];
  apiConfigsMap: Map<string, ApiConfig>;
  // ... other props ...
  history: HistoryItem[];
  nodeTimers: Record<string, number>;
  characterLibrary: CharacterLibraryItem[];
  characterReferenceBarExpanded: Record<string, boolean>;
  setCharacterReferenceBarExpanded: (updater: Updater<Record<string, boolean>>) => void;
  setCharactersOpen: (value: boolean) => void;
  updateNodeSettings: (
    nodeId: string,
    updates: Partial<GenImageSettings | GenVideoSettings>,
  ) => void;
  setActiveDropdown: (value: ActiveDropdownState) => void;
  activeDropdown: ActiveDropdownState;
  getStatusColor: (modelId: string) => string;
  getConnectedImageForInput: (nodeId: string, inputType?: string) => string | null;
  getPrimaryInputSourceNode: (nodeId: string, preferredInputType?: string) => GraphNode | null;
  getInputConnections: (nodeId: string, inputType?: string) => GraphConnection[];
  getNodeById: (nodeId: string) => GraphNode | null;
  setConnections: (updater: Updater<GraphConnection[]>) => void;
  isNanoBanana2: boolean;
  promptLibrary: PromptLibraryItem[];
  promptLibraryCollapsed: boolean;
  promptLibraryEditorOpen: boolean;
  promptLibraryForm: PromptLibraryForm;
  setPromptLibraryCollapsed: (value: Updater<boolean>) => void;
  setPromptLibraryEditorOpen: (value: Updater<boolean>) => void;
  setPromptLibraryForm: (updater: Updater<PromptLibraryForm>) => void;
  addPromptLibraryItem: NodeAction;
  applyLibraryPrompt: NodeAction;
  removePromptLibraryItem: NodeAction;
  getConnectedTextNodes: (nodeId: string) => string[];
  startGeneration: NodeAction;
};

export const GenNode = ({
  node,
  theme,
  connectedImages,
  apiConfigs,
  apiConfigsMap,
  history,
  nodeTimers,
  characterLibrary,
  characterReferenceBarExpanded,
  setCharacterReferenceBarExpanded,
  setCharactersOpen,
  updateNodeSettings,
  setActiveDropdown,
  activeDropdown,
  getStatusColor,
  getConnectedImageForInput,
  getPrimaryInputSourceNode,
  getInputConnections,
  getNodeById,
  setConnections,
  isNanoBanana2,
  promptLibrary,
  promptLibraryCollapsed,
  promptLibraryEditorOpen,
  promptLibraryForm,
  setPromptLibraryCollapsed,
  setPromptLibraryEditorOpen,
  setPromptLibraryForm,
  addPromptLibraryItem,
  applyLibraryPrompt,
  removePromptLibraryItem,
  getConnectedTextNodes,
  startGeneration,
}: GenNodeProps) => {
  const { usageCounts } = useModelUsageStore();

  const baseModelList =
    apiConfigs && apiConfigs.length > 0
      ? apiConfigs
      : Array.from(apiConfigsMap?.values ? apiConfigsMap.values() : []);

  const modelList = useMemo(() => {
    return sortModelsByUsage(baseModelList, usageCounts);
  }, [baseModelList, usageCounts]);

  // 添加对自动拼装连接标签的支持
  const currentPrompt =
    node.type === 'gen-image' ? node.settings?.prompt || '' : node.settings?.videoPrompt || '';
  const inputConnections = getInputConnections(node.id, 'default');
  const [previousConnections, setPreviousConnections] = useState<string[]>(
    inputConnections.map((c) => c.from),
  );
  const hasInitialized = useRef(false);

  // 内置运镜面板相关状态
  const [showCameraMovement, setShowCameraMovement] = useState(false);
  const editorRef = useRef<RichPromptEditorRef>(null);
  const upstreamNodeIds = useMemo(() => inputConnections.map((c) => c.from), [inputConnections]);
  const upstreamNodesData = useNodesData(upstreamNodeIds);

  useEffect(() => {
    const currentSources = inputConnections.map((c) => c.from);
    let addedSources = currentSources.filter((src) => !previousConnections.includes(src));

    if (!hasInitialized.current) {
      hasInitialized.current = true;
      if (!currentPrompt) {
        addedSources = currentSources;
      }
    }

    let newPrompt = currentPrompt;
    let promptChanged = false;

    if (addedSources.length > 0) {
      addedSources.forEach((sourceId) => {
        const sourceNode = getNodeById(sourceId);
        if (sourceNode?.type === 'camera-node') {
          // 检查 prompt 中是否有引用了"不存在/未连接"的摄像机节点的标签
          // 如果有，则将其 nodeId 替换为新连接的 sourceId（重新绑定）
          const cameraTagRegex = /\{\{node:([^}:]+):([^}]+)\}\}/g;
          let matchResult;
          const orphanedIds = new Set<string>();
          while ((matchResult = cameraTagRegex.exec(newPrompt)) !== null) {
            const tagNodeId = matchResult[1];
            // 如果这个 tagNodeId 不在当前连接列表中，且不是刚刚新加的
            if (tagNodeId !== sourceId && !currentSources.includes(tagNodeId)) {
              orphanedIds.add(tagNodeId);
            }
          }

          if (orphanedIds.size > 0) {
            // 用新 sourceId 替换所有孤立的旧摄像机 ID
            orphanedIds.forEach((oldId) => {
              const replaceRegex = new RegExp(`\\{\\{node:${oldId}:`, 'g');
              const replaced = newPrompt.replace(replaceRegex, `{{node:${sourceId}:`);
              if (replaced !== newPrompt) {
                newPrompt = replaced;
                promptChanged = true;
              }
            });

            // 去重：替换后可能出现重复的标签，去掉重复的
            const seenTags = new Set<string>();
            newPrompt = newPrompt.replace(/\{\{node:[^}]+\}\}/g, (tag) => {
              if (seenTags.has(tag)) return '';
              seenTags.add(tag);
              return tag;
            });
            newPrompt = newPrompt.replace(/  +/g, ' ').trim();
          } else {
            // 没有孤立标签，正常添加新标签
            const settings = sourceNode.settings || {};
            const props = ['camera', 'lens', 'focalLength', 'aperture'];
            props.forEach((prop) => {
              const val = (settings as any)[prop];
              if (val && val !== '不指定') {
                const tag = `{{node:${sourceId}:${prop}}}`;
                if (!newPrompt.includes(tag)) {
                  newPrompt = newPrompt ? `${newPrompt.trim()} ${tag}` : tag;
                  promptChanged = true;
                }
              }
            });
          }
        } else if (sourceNode?.type === 'text-node') {
          const tag = `{{node:${sourceId}}}`;
          if (!newPrompt.includes(tag)) {
            newPrompt = newPrompt ? `${newPrompt.trim()} ${tag}` : tag;
            promptChanged = true;
          }
        }
      });
    }

    if (promptChanged) {
      updateNodeSettings(
        node.id,
        node.type === 'gen-image' ? { prompt: newPrompt } : { videoPrompt: newPrompt },
      );
    }

    // 更新 prev 引用
    if (currentSources.join(',') !== previousConnections.join(',')) {
      setPreviousConnections(currentSources);
    }
  }, [
    inputConnections,
    currentPrompt,
    previousConnections,
    node.id,
    node.type,
    getNodeById,
    updateNodeSettings,
  ]);

  const getConnectionPreview = (connection: GraphConnection) => {
    const sourceNode = getNodeById(connection.from);
    const label = sourceNode ? getNodeSpec(sourceNode.type)?.label || sourceNode.type : '未知来源';
    let images: string[] = [];

    if (sourceNode) {
      if (sourceNode.type === 'video-input') {
        const selected = (sourceNode.selectedKeyframes || [])
          .map((frame: { url?: string | null }) => frame.url)
          .filter(Boolean) as string[];
        if (selected.length > 0) {
          images = selected;
        } else if (sourceNode.frames && sourceNode.frames[0]?.url) {
          images = [sourceNode.frames[0].url];
        }
      } else if (sourceNode.type === 'input-image' && sourceNode.content) {
        images = [sourceNode.content];
      } else if (sourceNode.type === 'preview') {
        if (
          Array.isArray(sourceNode.selectedPreviewImages) &&
          sourceNode.selectedPreviewImages.length > 0
        ) {
          images = sourceNode.selectedPreviewImages.filter(Boolean);
        } else if (sourceNode.selectedPreviewImage) {
          images = [sourceNode.selectedPreviewImage];
        } else if (sourceNode.content) {
          images = [sourceNode.content];
        } else if (sourceNode.previewMjImages && sourceNode.previewMjImages.length > 0) {
          images = [sourceNode.previewMjImages[0]];
        }
      } else if (sourceNode.type === 'gen-image' || sourceNode.type === 'gen-video') {
        const nodeHistory = history.filter(
          (h) => h.sourceNodeId === sourceNode.id && h.status === 'completed',
        );
        if (nodeHistory.length > 0) {
          const latest = nodeHistory[nodeHistory.length - 1];
          if (latest.mjImages && latest.mjImages.length > 0) {
            images = [...latest.mjImages];
          } else if (latest.resultUrl) {
            images = [latest.resultUrl];
          } else if (latest.resultUrls && latest.resultUrls.length > 0) {
            images = [...latest.resultUrls];
          }
        }
      }
    }

    return { label, sourceNode, images };
  };

  const currentModelId =
    apiConfigsMap.get(node.settings?.model ?? '')?.id ||
    apiConfigsMap.get(node.settings?.model ?? '')?.modelName ||
    node.settings?.model ||
    '';
  const currentProvider = apiConfigsMap.get(node.settings?.model ?? '')?.provider || '';
  const isMidjourneyModel =
    currentModelId.includes('mj') || currentProvider.toLowerCase().includes('midjourney');
  const isVeo31 =
    apiConfigsMap.get(node.settings?.model ?? '')?.modelName === 'veo3.1' ||
    currentModelId === 'veo3.1';
  const isVeoFramesEnabled = node.type === 'gen-video' && Boolean(node.settings?.veoFramesMode);
  const genVideoSettings: GenVideoSettings | null =
    node.type === 'gen-video' ? node.settings : null;

  const inputHandleGroups = (() => {
    const spec = getNodeSpec(node.type);
    const handles = spec?.handles?.filter((handle) => handle.kind === 'target') || [];
    const visibleHandles = handles.filter((handle) => {
      if (node.type === 'gen-image' && (handle.id === 'oref' || handle.id === 'sref')) {
        return isMidjourneyModel;
      }
      if (node.type === 'gen-video' && (handle.id === 'veo_start' || handle.id === 'veo_end')) {
        return isVeo31 && isVeoFramesEnabled;
      }
      return true;
    });
    return visibleHandles
      .map((handle) => ({
        handle,
        connections: getInputConnections(node.id, handle.id),
      }))
      .filter((group) => group.connections.length > 0);
  })();

  const handleConnectionDragStart = (
    event: DragEvent<HTMLButtonElement>,
    handleId: string,
    connectionId: string,
  ) => {
    event.stopPropagation();
    event.dataTransfer.setData('application/x-connection-id', connectionId);
    event.dataTransfer.setData('application/x-handle-id', handleId);
    event.dataTransfer.effectAllowed = 'move';
  };

  const handleConnectionDrop = (
    event: DragEvent<HTMLDivElement>,
    handleId: string,
    targetConnectionId: string,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    const draggedId = event.dataTransfer.getData('application/x-connection-id');
    const draggedHandle = event.dataTransfer.getData('application/x-handle-id');
    if (
      !draggedId ||
      !draggedHandle ||
      draggedHandle !== handleId ||
      draggedId === targetConnectionId
    ) {
      return;
    }
    const current = getInputConnections(node.id, handleId);
    const orderedIds = current.map((conn) => conn.id);
    const fromIndex = orderedIds.indexOf(draggedId);
    const toIndex = orderedIds.indexOf(targetConnectionId);
    if (fromIndex < 0 || toIndex < 0) return;
    const nextOrder = [...orderedIds];
    const [moved] = nextOrder.splice(fromIndex, 1);
    nextOrder.splice(toIndex, 0, moved);
    setConnections((prev) => applyConnectionOrder(prev, node.id, handleId, nextOrder));
  };
  // 查找当前节点对应的正在生成的历史记录
  const activeTask = history.find(
    (h) => h.sourceNodeId === node.id && (h.status === 'generating' || h.status === 'completed'),
  );
  const isGenerating = activeTask && activeTask.status === 'generating';
  const finalDuration = activeTask?.durationMs ? (activeTask.durationMs / 1000).toFixed(1) : null;
  const elapsedSeconds = nodeTimers[node.id] || 0;

  return (
    <div className="p-3 flex flex-col h-full pointer-events-auto">
      {/* 计时器显示 */}
      {(isGenerating || finalDuration) && (
        <div
          className={`mb-2 px-2 py-1 rounded text-[10px] font-mono text-center ${
            theme === 'dark'
              ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
              : 'bg-blue-50 text-blue-600 border border-blue-200'
          }`}
        >
          {isGenerating ? (
            <span>⏱ {elapsedSeconds.toFixed(1)}s</span>
          ) : (
            <span>✓ 完成 {finalDuration}s</span>
          )}
        </div>
      )}
      <div
        className={`flex items-center gap-1.5 mb-2 text-xs font-semibold shrink-0 ${
          theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'
        }`}
      >
        {node.type === 'gen-image' ? (
          <Wand2 size={12} className="text-blue-400" />
        ) : (
          <Video size={12} className="text-purple-400" />
        )}
        <span>{node.type === 'gen-image' ? 'AI 绘图' : 'AI 视频'}</span>
      </div>
      {connectedImages.length > 0 && (
        <div
          className={`mb-2 rounded-lg border p-2 relative group/ref ${
            theme === 'dark'
              ? 'bg-zinc-900/50 border-purple-500/20'
              : 'bg-violet-50 border-violet-200'
          }`}
        >
          <div className="flex justify-between items-center mb-1.5">
            <span
              className={`text-[10px] font-medium flex items-center gap-1 ${
                theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'
              }`}
            >
              <ImagePlus size={10} />
              引用成功
            </span>
            <span
              className={`text-[9px] font-mono ${
                theme === 'dark' ? 'text-zinc-500' : 'text-zinc-500'
              }`}
            >
              {connectedImages.length}/10
            </span>
          </div>
          <div className="flex -space-x-2 overflow-visible pb-1 items-center custom-scrollbar pl-1">
            {connectedImages.map((imgSrc, idx) => (
              <div
                key={idx}
                className={`relative shrink-0 flex flex-col items-center gap-0 ${
                  theme === 'dark' ? '' : ''
                }`}
              >
                <div className="relative">
                  <span
                    className="absolute -top-1 -left-1 w-4 h-4 text-[9px] font-semibold rounded-full bg-zinc-700 text-white select-none flex items-center justify-center border border-white/70 shadow-sm leading-none pointer-events-none"
                    style={{ zIndex: 30 }}
                  >
                    {idx + 1}
                  </span>
                  <div
                    className={`relative w-8 h-8 rounded-full border-2 thumb-stack-item cursor-pointer overflow-hidden ${
                      theme === 'dark' ? 'border-[#18181b] bg-zinc-800' : 'border-white bg-zinc-200'
                    }`}
                    style={{ zIndex: 10 - idx }}
                  >
                    <img src={imgSrc} className="w-full h-full object-cover" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {inputHandleGroups.length > 0 && (
        <div
          className={`mb-2 rounded-lg border p-2 space-y-2 ${
            theme === 'dark' ? 'bg-zinc-900/40 border-zinc-800' : 'bg-white border-zinc-200'
          }`}
        >
          <div
            className={`text-[10px] font-semibold ${theme === 'dark' ? 'text-zinc-300' : 'text-zinc-600'}`}
          >
            输入排序
          </div>
          {inputHandleGroups.map((group) => {
            const label = group.handle.id === 'default' ? '默认输入' : group.handle.id;
            const isOrderable = group.handle.orderable !== false;
            return (
              <div key={group.handle.id} className="space-y-1">
                <div
                  className={`text-[10px] font-medium ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-500'}`}
                >
                  {label}
                </div>
                <div className="space-y-1">
                  {group.connections.map((conn) => {
                    const preview = getConnectionPreview(conn);
                    const previewUrl = preview.images[0];
                    return (
                      <div
                        key={conn.id}
                        className={`flex items-center gap-2 px-2 py-1 rounded border text-[10px] nodrag nowheel ${
                          theme === 'dark'
                            ? 'border-zinc-800 bg-zinc-950/50'
                            : 'border-zinc-200 bg-zinc-50'
                        }`}
                        onDragOver={(event) => {
                          if (!isOrderable) return;
                          event.preventDefault();
                          event.stopPropagation();
                          event.dataTransfer.dropEffect = 'move';
                        }}
                        onDrop={(event) => {
                          if (!isOrderable) return;
                          handleConnectionDrop(event, group.handle.id, conn.id);
                        }}
                        onMouseDown={(event) => event.stopPropagation()}
                      >
                        {isOrderable ? (
                          <button
                            type="button"
                            draggable
                            className={`text-[12px] px-1 cursor-grab active:cursor-grabbing nodrag ${theme === 'dark' ? 'text-zinc-500' : 'text-zinc-400'}`}
                            onDragStart={(event) =>
                              handleConnectionDragStart(event, group.handle.id, conn.id)
                            }
                            onMouseDown={(event) => event.stopPropagation()}
                          >
                            ⋮⋮
                          </button>
                        ) : (
                          <span className="w-4 inline-flex" />
                        )}
                        {previewUrl ? (
                          <img
                            src={previewUrl}
                            className="w-6 h-6 rounded object-cover border border-zinc-700/30"
                            onMouseDown={(event) => event.stopPropagation()}
                          />
                        ) : (
                          <div
                            className={`w-6 h-6 rounded flex items-center justify-center border text-[9px] ${
                              theme === 'dark'
                                ? 'border-zinc-700 text-zinc-500 bg-zinc-900'
                                : 'border-zinc-300 text-zinc-400 bg-zinc-100'
                            }`}
                          >
                            {preview.label.slice(0, 2)}
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div
                            className={`truncate ${theme === 'dark' ? 'text-zinc-300' : 'text-zinc-600'}`}
                          >
                            {preview.label}
                          </div>
                          {preview.images.length > 1 && (
                            <div
                              className={`text-[9px] ${theme === 'dark' ? 'text-zinc-500' : 'text-zinc-400'}`}
                            >
                              +{preview.images.length - 1} 张
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          className={`px-1 rounded nodrag ${
                            theme === 'dark'
                              ? 'text-zinc-500 hover:text-red-400'
                              : 'text-zinc-400 hover:text-red-500'
                          }`}
                          onMouseDown={(event) => event.stopPropagation()}
                          onClick={() =>
                            setConnections((prev) => removeConnectionWithOrder(prev, conn.id))
                          }
                        >
                          ×
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div
        className={`rounded-lg p-3 mb-2 border focus-within:border-blue-500/30 transition-colors flex-1 flex flex-col ${
          theme === 'dark' ? 'bg-zinc-950/50 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
        }`}
      >
        {/* 蒙版已连接状态提示（仅 gen-image 节点） */}
        {node.type === 'gen-image' &&
          (() => {
            // 检查当前节点或上游节点是否有蒙版
            const hasMaskInCurrent = node?.maskContent;

            // 查找连接到当前节点的源节点（优先查找 default 输入，如果没有则查找所有输入）
            const sourceNode = getPrimaryInputSourceNode(node.id, 'default');
            const hasMaskFromSource = sourceNode && sourceNode.maskContent;
            const hasMask = hasMaskInCurrent || hasMaskFromSource;

            if (hasMask) {
              return (
                <div
                  className={`flex items-center gap-1.5 mb-2 px-2 py-1 rounded text-[10px] font-medium ${
                    theme === 'dark'
                      ? 'bg-purple-900/30 text-purple-300 border border-purple-800'
                      : 'bg-purple-50 text-purple-600 border border-purple-200'
                  }`}
                >
                  <Eraser size={12} />
                  <span>{hasMaskFromSource ? '已链接蒙版区域' : '已设置蒙版区域'}</span>
                </div>
              );
            }
            return null;
          })()}
        <div className="flex items-start gap-2 mb-1 flex-1 h-full min-h-0">
          <RichPromptEditor
            ref={editorRef}
            value={currentPrompt}
            onChange={(val) =>
              updateNodeSettings(
                node.id,
                node.type === 'gen-image' ? { prompt: val } : { videoPrompt: val },
              )
            }
            getNodeById={getNodeById}
            nodesData={upstreamNodesData}
            theme={theme}
            className={
              theme === 'dark'
                ? 'text-zinc-300 placeholder-zinc-600'
                : 'text-zinc-800 placeholder-zinc-400'
            }
          />
          <div className="flex flex-col gap-1 shrink-0">
            {node.type === 'gen-video' &&
              (node.settings?.model === 'sora-2' || node.settings?.model === 'sora-2-pro') &&
              characterLibrary.length > 0 && (
                <div className="relative shrink-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setCharactersOpen(true);
                    }}
                    className={`p-1.5 rounded transition-colors ${
                      theme === 'dark'
                        ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                        : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200'
                    }`}
                    title="插入角色"
                  >
                    <Users size={14} />
                  </button>
                </div>
              )}
          </div>
        </div>

        {/* 底部运镜悬浮栏 */}
        {node.type === 'gen-video' && (
          <div className="mt-1">
            <CameraMovementBar
              theme={theme}
              onInsert={(config, summary) => {
                if (editorRef.current) {
                  const tagData = summary + '|' + Object.values(config).join(', ');
                  editorRef.current.insertTag(`{{camera-movement:${tagData}}}`);
                }
              }}
            />
          </div>
        )}
      </div>

      {/* 角色引用栏 (仅 Sora 模型) */}
      {node.type === 'gen-video' &&
        (() => {
          const currentModel = node.settings?.model || '';
          const modelConfig = apiConfigsMap.get(currentModel);
          const modelName = modelConfig?.modelName || modelConfig?.id || currentModel;
          const isSora = modelName && (modelName.includes('sora') || currentModel.includes('sora'));

          if (!isSora || characterLibrary.length === 0) return null;

          const currentPrompt = node.settings?.videoPrompt || '';
          const isExpanded = characterReferenceBarExpanded[node.id] || false;
          const maxVisible = 5; // 最多显示5个角色，超过则显示展开按钮
          const shouldShowExpand = characterLibrary.length > maxVisible;

          return (
            <div
              className="border-t border-dashed mt-1"
              style={{
                borderColor:
                  theme === 'dark' ? 'rgba(63, 63, 70, 0.5)' : 'rgba(161, 161, 170, 0.5)',
              }}
            >
              <div className="flex items-center justify-between py-1 px-1">
                <div className="flex gap-2 overflow-x-auto py-2 flex-1 custom-scrollbar">
                  {(isExpanded ? characterLibrary : characterLibrary.slice(0, maxVisible)).map(
                    (char) => {
                      const tag = `@${char.username}`;
                      const isActive = currentPrompt.includes(tag);

                      return (
                        <button
                          key={char.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            let newPrompt = currentPrompt || '';
                            if (isActive) {
                              // 移除标签，并清理多余空格
                              newPrompt = newPrompt
                                .replace(tag, '')
                                .replace(/\s{2,}/g, ' ')
                                .trim();
                            } else {
                              // 添加标签到末尾（前后加空格）
                              newPrompt = newPrompt.trim();
                              newPrompt = newPrompt ? `${newPrompt} ${tag} ` : `${tag} `;
                            }
                            updateNodeSettings(node.id, { videoPrompt: newPrompt });
                          }}
                          className={`relative shrink-0 transition-all ${isActive ? 'scale-110' : 'opacity-70 hover:opacity-100'}`}
                          title={char.username}
                        >
                          <img
                            src={char.profile_picture_url || ''}
                            alt={char.username}
                            className={`w-8 h-8 rounded-full object-cover border-2 ${
                              isActive
                                ? 'border-blue-500 ring-2 ring-blue-500'
                                : 'border-transparent'
                            }`}
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                          {/* 右下角显示小的链接图标表示可用 */}
                          <div className="absolute -bottom-0.5 -right-0.5 bg-black/50 rounded-full p-0.5">
                            <LinkIcon size={8} className="text-green-400" />
                          </div>
                        </button>
                      );
                    },
                  )}
                </div>
                {shouldShowExpand && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isExpanded) {
                        // 收起：关闭展开状态
                        setCharacterReferenceBarExpanded((prev) => {
                          const updated = { ...prev };
                          delete updated[node.id];
                          return updated;
                        });
                      } else {
                        // 展开：打开角色库侧边栏
                        setCharactersOpen(true);
                        setCharacterReferenceBarExpanded((prev) => ({ ...prev, [node.id]: true }));
                      }
                    }}
                    className={`shrink-0 px-2 py-1 text-[10px] rounded transition-colors ml-2 ${
                      theme === 'dark'
                        ? 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                        : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                    }`}
                    title={isExpanded ? '收起' : '打开角色库'}
                  >
                    {isExpanded ? '收起' : `+${characterLibrary.length - maxVisible}`}
                  </button>
                )}
              </div>
            </div>
          );
        })()}

      {/* Veo 3.1 首尾帧 UI（仅 veo3.1 且开启“首尾帧”时显示） */}
      {node.type === 'gen-video' &&
        (() => {
          const currentModel = apiConfigsMap.get(node.settings?.model);
          const isVeo31 = currentModel?.modelName === 'veo3.1';
          if (!isVeo31 || !node.settings?.veoFramesMode) return null;

          const startFrame = getConnectedImageForInput(node.id, 'veo_start');
          const endFrame = getConnectedImageForInput(node.id, 'veo_end');

          return (
            <div
              className={`mb-2 rounded-lg border p-3 space-y-2 ${
                theme === 'dark'
                  ? 'bg-zinc-900/40 border-emerald-500/20'
                  : 'bg-emerald-50 border-emerald-200'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div
                className={`text-[11px] font-semibold ${theme === 'dark' ? 'text-zinc-200' : 'text-zinc-700'}`}
              >
                Veo 3.1 首尾帧
              </div>
              <div
                className={`text-[10px] ${theme === 'dark' ? 'text-zinc-500' : 'text-zinc-500'}`}
              >
                第一张为首帧，第二张为尾帧（最多 2 张）
              </div>

              {/* 首帧 */}
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex w-2 h-2 rounded-full border ${
                    startFrame
                      ? 'bg-emerald-400 border-emerald-300'
                      : theme === 'dark'
                        ? 'bg-zinc-700 border-zinc-600'
                        : 'bg-zinc-300 border-zinc-200'
                  }`}
                />
                <div className="flex items-center justify-between flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-medium ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-600'}`}
                    >
                      首帧
                    </span>
                    {startFrame && <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>}
                  </div>
                  {startFrame ? (
                    <div className="w-8 h-8 rounded overflow-hidden border border-zinc-700/40">
                      <img src={startFrame} className="w-full h-full object-cover" />
                    </div>
                  ) : (
                    <span
                      className={`text-[10px] ${theme === 'dark' ? 'text-zinc-600' : 'text-zinc-400'}`}
                    >
                      未连接
                    </span>
                  )}
                </div>
              </div>

              {/* 尾帧 */}
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex w-2 h-2 rounded-full border ${
                    endFrame
                      ? 'bg-emerald-400 border-emerald-300'
                      : theme === 'dark'
                        ? 'bg-zinc-700 border-zinc-600'
                        : 'bg-zinc-300 border-zinc-200'
                  }`}
                />
                <div className="flex items-center justify-between flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-medium ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-600'}`}
                    >
                      尾帧
                    </span>
                    {endFrame && <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>}
                  </div>
                  {endFrame ? (
                    <div className="w-8 h-8 rounded overflow-hidden border border-zinc-700/40">
                      <img src={endFrame} className="w-full h-full object-cover" />
                    </div>
                  ) : (
                    <span
                      className={`text-[10px] ${theme === 'dark' ? 'text-zinc-600' : 'text-zinc-400'}`}
                    >
                      未连接
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

      {/* Midjourney指令UI: oref, ow, sref */}
      {node.type === 'gen-image' &&
        (() => {
          const currentModel = apiConfigsMap.get(node.settings?.model);
          const isMidjourney =
            currentModel &&
            (currentModel.id.includes('mj') ||
              currentModel.provider.toLowerCase().includes('midjourney'));
          return isMidjourney;
        })() &&
        (() => {
          const orefConnected = getConnectedImageForInput(node.id, 'oref');
          const srefConnected = getConnectedImageForInput(node.id, 'sref');
          return (
            <div className="flex flex-col gap-1.5 mb-2 relative" data-mj-instructions="true">
              {/* oref指令 */}
              <div
                className="relative flex items-center gap-1.5 overflow-visible"
                data-mj-oref="true"
              >
                <Handle
                  id="oref"
                  type="target"
                  position={Position.Left}
                  className="input-point"
                  style={{ left: '-16px', top: '50%' }}
                />
                <span
                  className={`inline-flex w-2 h-2 rounded-full border ${
                    orefConnected
                      ? 'bg-blue-500 border-blue-400'
                      : theme === 'dark'
                        ? 'bg-zinc-700 border-zinc-600'
                        : 'bg-zinc-300 border-zinc-200'
                  }`}
                />
                <div className="flex items-center gap-1.5 flex-1">
                  <span
                    className={`text-[10px] font-medium ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-600'}`}
                  >
                    oref
                  </span>
                  {orefConnected && <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>}
                </div>
              </div>

              {/* ow指令 */}
              <div className="relative flex items-center gap-1.5">
                <div className="w-0.5rem h-0.5rem mr-0.25rem ml-2"></div>
                <div className="flex items-center gap-1.5 flex-1">
                  <span
                    className={`text-[10px] font-medium ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-600'}`}
                  >
                    ow
                  </span>
                  {node.settings?.mjOw && node.settings.mjOw > 0 && (
                    <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>
                  )}
                </div>
                <input
                  type="number"
                  min="1"
                  max="1000"
                  placeholder="1-1000"
                  value={node.settings?.mjOw || ''}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    if (isNaN(val) || val < 1) {
                      updateNodeSettings(node.id, { mjOw: '' });
                    } else if (val > 1000) {
                      updateNodeSettings(node.id, { mjOw: 1000 });
                    } else {
                      updateNodeSettings(node.id, { mjOw: val });
                    }
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                  className={`flex-1 px-2 py-1 rounded text-[10px] border outline-none focus:border-blue-500/50 ${
                    theme === 'dark'
                      ? 'bg-zinc-900/50 border-zinc-700 text-zinc-300 placeholder-zinc-600'
                      : 'bg-white border-zinc-300 text-zinc-800 placeholder-zinc-400'
                  }`}
                />
              </div>

              {/* sref指令 */}
              <div
                className="relative flex items-center gap-1.5 overflow-visible"
                data-mj-sref="true"
              >
                <Handle
                  id="sref"
                  type="target"
                  position={Position.Left}
                  className="input-point"
                  style={{ left: '-16px', top: '50%' }}
                />
                <span
                  className={`inline-flex w-2 h-2 rounded-full border ${
                    srefConnected
                      ? 'bg-blue-500 border-blue-400'
                      : theme === 'dark'
                        ? 'bg-zinc-700 border-zinc-600'
                        : 'bg-zinc-300 border-zinc-200'
                  }`}
                />
                <div className="flex items-center gap-1.5 flex-1">
                  <span
                    className={`text-[10px] font-medium ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-600'}`}
                  >
                    sref
                  </span>
                  {srefConnected && <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>}
                </div>
              </div>
            </div>
          );
        })()}
      {node.type === 'gen-image' && isNanoBanana2 && (
        <div
          className={`mb-2 rounded-lg border p-3 space-y-2 ${
            theme === 'dark' ? 'bg-zinc-900/50 border-zinc-800' : 'bg-white border-zinc-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <button
              className="flex items-center gap-1 text-[11px] font-semibold"
              onClick={() => setPromptLibraryCollapsed((v) => !v)}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <span className={theme === 'dark' ? 'text-zinc-200' : 'text-zinc-700'}>
                常用提示词库
              </span>
              <ChevronRight
                size={12}
                className={`transition-transform ${promptLibraryCollapsed ? '' : 'rotate-90'} ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-500'}`}
              />
            </button>
            <div className="flex items-center gap-2 text-[10px]">
              <span className={theme === 'dark' ? 'text-zinc-500' : 'text-zinc-500'}>
                {promptLibrary.length} 项
              </span>
              <button
                className={`px-2 py-0.5 rounded text-[10px] border ${theme === 'dark' ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-800' : 'border-zinc-300 text-zinc-700 hover:bg-zinc-100'}`}
                onClick={() => setPromptLibraryEditorOpen((v) => !v)}
                onMouseDown={(e) => e.stopPropagation()}
              >
                {promptLibraryEditorOpen ? '收起' : '管理'}
              </button>
            </div>
          </div>
          {!promptLibraryCollapsed && (
            <div className="space-y-2">
              <div className="max-h-36 overflow-y-auto custom-scrollbar flex flex-wrap gap-2">
                {promptLibrary.map((item) => (
                  <div
                    key={item.id}
                    className={`border rounded-lg px-2 py-1.5 flex items-center gap-2 text-[11px] ${theme === 'dark' ? 'border-zinc-700 bg-zinc-950/50 text-zinc-200' : 'border-zinc-200 bg-zinc-50 text-zinc-700'}`}
                  >
                    <span className="font-medium whitespace-nowrap">{item.name}</span>
                    <button
                      onClick={() => applyLibraryPrompt(node.id, item.prompt)}
                      className="px-2 py-0.5 rounded text-[10px] bg-blue-600 text-white hover:bg-blue-500 transition-colors"
                      onMouseDown={(e) => e.stopPropagation()}
                    >
                      应用
                    </button>
                    {promptLibraryEditorOpen && (
                      <button
                        onClick={() => removePromptLibraryItem(item.id)}
                        className={`px-2 py-0.5 rounded text-[10px] border ${theme === 'dark' ? 'border-red-500/50 text-red-400 hover:bg-red-500/10' : 'border-red-200 text-red-600 hover:bg-red-50'}`}
                        onMouseDown={(e) => e.stopPropagation()}
                      >
                        删除
                      </button>
                    )}
                  </div>
                ))}
                {promptLibrary.length === 0 && (
                  <div
                    className={`text-[11px] ${theme === 'dark' ? 'text-zinc-500' : 'text-zinc-400'}`}
                  >
                    暂无常用提示词
                  </div>
                )}
              </div>
              {promptLibraryEditorOpen && (
                <div className="grid grid-cols-1 gap-1.5">
                  <input
                    type="text"
                    value={promptLibraryForm.name}
                    onChange={(e) =>
                      setPromptLibraryForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="自定义名称（例如：柔光人像）"
                    className={`w-full px-2 py-1 text-[11px] rounded border ${theme === 'dark' ? 'bg-zinc-900 border-zinc-700 text-zinc-200 placeholder:text-zinc-600' : 'bg-white border-zinc-300 text-zinc-800 placeholder:text-zinc-400'}`}
                    onMouseDown={(e) => e.stopPropagation()}
                  />
                  <textarea
                    value={promptLibraryForm.prompt}
                    onChange={(e) =>
                      setPromptLibraryForm((prev) => ({ ...prev, prompt: e.target.value }))
                    }
                    placeholder="输入提示词内容..."
                    className={`w-full min-h-[70px] px-2 py-1 text-[11px] rounded border resize-none custom-scrollbar ${theme === 'dark' ? 'bg-zinc-900 border-zinc-700 text-zinc-200 placeholder:text-zinc-600' : 'bg-white border-zinc-300 text-zinc-800 placeholder:text-zinc-400'}`}
                    onMouseDown={(e) => e.stopPropagation()}
                  />
                  <button
                    onClick={addPromptLibraryItem}
                    className="w-full py-1.5 rounded text-[11px] font-medium bg-blue-600 hover:bg-blue-500 text-white transition-colors"
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    添加到常用提示词库
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
      <div
        className={`mt-auto pt-2 flex items-center justify-between shrink-0 relative gap-2 border-t ${
          theme === 'dark' ? 'border-zinc-800/50' : 'border-zinc-200'
        }`}
      >
        <div className="relative flex-1 min-w-0">
          <button
            title={formatApiConfigLabel(apiConfigsMap.get(node.settings?.model))}
            onClick={(e) => {
              e.stopPropagation();
              setActiveDropdown(
                activeDropdown?.type === 'model' ? null : { nodeId: node.id, type: 'model' },
              );
            }}
            className={`flex items-center gap-2 pl-1 pr-2 py-1 rounded text-[10px] transition-colors border w-full ${
              theme === 'dark'
                ? 'bg-zinc-800/50 hover:bg-zinc-800 text-zinc-300 border-zinc-700/50'
                : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700 border-zinc-300'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${getStatusColor(node.settings?.model)}`}
            ></span>
            <span className="truncate">
              {formatApiConfigLabel(apiConfigsMap.get(node.settings?.model))}
            </span>
          </button>
          {activeDropdown?.nodeId === node.id && activeDropdown.type === 'model' && (
            <div
              className={`absolute bottom-full left-0 mb-1 w-48 rounded-lg shadow-xl p-1 z-[60] border max-h-64 overflow-y-auto custom-scrollbar nowheel ${
                theme === 'dark' ? 'bg-[#18181b] border-zinc-700' : 'bg-white border-zinc-200'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
              onWheel={(e) => e.stopPropagation()}
            >
              {modelList
                .filter(
                  (m) =>
                    m.type === (node.type === 'gen-image' ? 'Image' : 'Video') &&
                    !DELETED_MODEL_IDS.includes(m.id),
                )
                .map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      const nextSettings: Record<string, any> = { model: m.id };
                      if (m.id === 'grok-3') {
                        nextSettings.ratio = '3:2';
                        nextSettings.duration = '8s';
                        nextSettings.resolution = '1080P';
                      }
                      updateNodeSettings(node.id, nextSettings);
                      setActiveDropdown(null);
                    }}
                    className={`w-full flex items-center justify-between px-2 py-1.5 rounded text-left transition-colors ${
                      theme === 'dark'
                        ? 'hover:bg-zinc-800 text-zinc-300'
                        : 'hover:bg-zinc-100 text-zinc-700'
                    }`}
                  >
                    <span className="text-xs font-medium truncate">{formatApiConfigLabel(m)}</span>
                    <div
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ml-2 ${getStatusColor(m.id)}`}
                    ></div>
                  </button>
                ))}
            </div>
          )}
        </div>

        {/* Midjourney版本选择器 */}
        {node.type === 'gen-image' &&
          (() => {
            const currentModel = apiConfigsMap.get(node.settings?.model);
            return (
              currentModel &&
              (currentModel.id.includes('mj') ||
                currentModel.provider.toLowerCase().includes('midjourney'))
            );
          })() && (
            <div className="relative flex-1 min-w-0">
              <button
                title={
                  MJ_VERSIONS.find((v) => v.value === node.settings?.mjVersion)?.label || 'MJ V7'
                }
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveDropdown(
                    activeDropdown?.type === 'mjVersion' && activeDropdown.nodeId === node.id
                      ? null
                      : { nodeId: node.id, type: 'mjVersion' },
                  );
                }}
                className={`flex items-center gap-2 pl-1 pr-2 py-1 rounded text-[10px] transition-colors border w-full ${
                  theme === 'dark'
                    ? 'bg-zinc-800/50 hover:bg-zinc-800 text-zinc-300 border-zinc-700/50'
                    : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700 border-zinc-300'
                }`}
              >
                <span className="truncate">
                  {MJ_VERSIONS.find((v) => v.value === node.settings?.mjVersion)?.label || 'MJ V7'}
                </span>
              </button>
              {activeDropdown?.nodeId === node.id && activeDropdown.type === 'mjVersion' && (
                <div
                  className={`absolute bottom-full left-0 mb-1 w-32 rounded-lg shadow-xl p-1 z-[60] border max-h-64 overflow-y-auto custom-scrollbar ${
                    theme === 'dark' ? 'bg-[#18181b] border-zinc-700' : 'bg-white border-zinc-200'
                  }`}
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  {MJ_VERSIONS.map((v) => (
                    <button
                      key={v.value}
                      onClick={() => {
                        updateNodeSettings(node.id, { mjVersion: v.value });
                        setActiveDropdown(null);
                      }}
                      className={`w-full flex items-center justify-between px-2 py-1.5 rounded text-left transition-colors ${
                        theme === 'dark'
                          ? 'hover:bg-zinc-800 text-zinc-300'
                          : 'hover:bg-zinc-100 text-zinc-700'
                      } ${node.settings?.mjVersion === v.value ? (theme === 'dark' ? 'bg-zinc-800' : 'bg-zinc-100') : ''}`}
                    >
                      <span className="text-xs font-medium">{v.label}</span>
                      {node.settings?.mjVersion === v.value && (
                        <svg
                          className="w-3 h-3 text-green-500"
                          fill="currentColor"
                          viewBox="0 0 20 20"
                        >
                          <path
                            fillRule="evenodd"
                            d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                            clipRule="evenodd"
                          />
                        </svg>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

        <div className="flex gap-1 shrink-0">
          <div className="relative">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setActiveDropdown(
                  activeDropdown?.type === 'ratio' && activeDropdown.nodeId === node.id
                    ? null
                    : { nodeId: node.id, type: 'ratio' },
                );
              }}
              className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] border ${
                theme === 'dark'
                  ? 'bg-zinc-800/50 hover:bg-zinc-800 text-zinc-400 border-zinc-700/50'
                  : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-600 border-zinc-300'
              }`}
            >
              {node.settings?.ratio || 'Auto'}
            </button>
            {activeDropdown?.nodeId === node.id && activeDropdown.type === 'ratio' && (
              <div
                className={`absolute bottom-full left-1/2 -translate-x-1/2 mb-1 w-20 rounded-lg shadow-xl p-1 z-[60] border ${
                  theme === 'dark' ? 'bg-[#18181b] border-zinc-700' : 'bg-white border-zinc-200'
                }`}
                onMouseDown={(e) => e.stopPropagation()}
              >
                {getRatiosForModel(node.settings?.model).map((r) => (
                  <button
                    key={r}
                    onClick={() => {
                      updateNodeSettings(node.id, { ratio: r });
                      setActiveDropdown(null);
                    }}
                    className={`w-full text-center py-1 text-[10px] rounded ${
                      theme === 'dark'
                        ? 'text-zinc-300 hover:bg-zinc-800'
                        : 'text-zinc-700 hover:bg-zinc-100'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}
          </div>

          {node.type === 'gen-video' &&
            (() => {
              const currentModel = apiConfigsMap.get(node.settings?.model);
              const modelId = currentModel?.id || currentModel?.modelName || '';
              const isGrok = modelId.includes('grok');
              return isGrok ? (
                <div className="relative">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveDropdown(
                        activeDropdown?.type === 'vres' && activeDropdown.nodeId === node.id
                          ? null
                          : { nodeId: node.id, type: 'vres' },
                      );
                    }}
                    className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] border ${
                      theme === 'dark'
                        ? 'bg-zinc-800/50 hover:bg-zinc-800 text-zinc-400 border-zinc-700/50'
                        : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-600 border-zinc-300'
                    }`}
                  >
                    {node.settings?.resolution || '1080P'}
                  </button>
                  {activeDropdown?.nodeId === node.id && activeDropdown.type === 'vres' && (
                    <div
                      className={`absolute bottom-full left-1/2 -translate-x-1/2 mb-1 w-24 rounded-lg shadow-xl p-1 z-[60] border ${
                        theme === 'dark'
                          ? 'bg-[#18181b] border-zinc-700'
                          : 'bg-white border-zinc-200'
                      }`}
                      onMouseDown={(e) => e.stopPropagation()}
                    >
                      {VIDEO_RES_OPTIONS.map((r) => (
                        <button
                          key={r}
                          onClick={() => {
                            updateNodeSettings(node.id, { resolution: r });
                            setActiveDropdown(null);
                          }}
                          className={`w-full text-center py-1 text-[10px] rounded ${
                            theme === 'dark'
                              ? 'text-zinc-300 hover:bg-zinc-800'
                              : 'text-zinc-700 hover:bg-zinc-100'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : null;
            })()}

          {node.type === 'gen-image' &&
          (() => {
            const currentModel = apiConfigsMap.get(node.settings?.model);
            const isMidjourney =
              currentModel &&
              (currentModel.id.includes('mj') ||
                currentModel.provider.toLowerCase().includes('midjourney'));
            return !isMidjourney;
          })() ? (
            <>
              <div className="relative">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveDropdown(
                      activeDropdown?.type === 'res' && activeDropdown.nodeId === node.id
                        ? null
                        : { nodeId: node.id, type: 'res' },
                    );
                  }}
                  className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] border ${
                    theme === 'dark'
                      ? 'bg-zinc-800/50 hover:bg-zinc-800 text-zinc-400 border-zinc-700/50'
                      : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-600 border-zinc-300'
                  }`}
                >
                  {(() => {
                    const currentModel = apiConfigsMap.get(node.settings?.model);
                    const modelId = currentModel?.id || currentModel?.modelName || '';
                    const availableResolutions = getResolutionsForModel(modelId);
                    const currentResolution = node.settings?.resolution || 'Auto';
                    // 如果当前分辨率不在可用选项中，使用第一个可用选项作为显示值
                    const displayResolution = availableResolutions.includes(currentResolution)
                      ? currentResolution
                      : availableResolutions[0] || 'Auto';
                    // 如果当前分辨率不在可用选项中，自动更新
                    if (
                      !availableResolutions.includes(currentResolution) &&
                      availableResolutions.length > 0
                    ) {
                      setTimeout(() => {
                        updateNodeSettings(node.id, { resolution: availableResolutions[0] });
                      }, 0);
                    }
                    return displayResolution;
                  })()}
                </button>
                {activeDropdown?.nodeId === node.id &&
                  activeDropdown.type === 'res' &&
                  (() => {
                    const currentModel = apiConfigsMap.get(node.settings?.model);
                    const modelId = currentModel?.id || currentModel?.modelName || '';
                    const availableResolutions = getResolutionsForModel(modelId);
                    return (
                      <div
                        className={`absolute bottom-full right-0 mb-1 w-24 rounded-lg shadow-xl p-1 z-[60] border ${
                          theme === 'dark'
                            ? 'bg-[#18181b] border-zinc-700'
                            : 'bg-white border-zinc-200'
                        }`}
                        onMouseDown={(e) => e.stopPropagation()}
                      >
                        {availableResolutions.map((r) => (
                          <button
                            key={r}
                            onClick={() => {
                              updateNodeSettings(node.id, { resolution: r });
                              setActiveDropdown(null);
                            }}
                            className={`w-full text-center py-1 text-[10px] rounded ${
                              theme === 'dark'
                                ? 'text-zinc-300 hover:bg-zinc-800'
                                : 'text-zinc-700 hover:bg-zinc-100'
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    );
                  })()}
              </div>
              {/* 生成数量选择器 */}
              <div className="relative">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveDropdown(
                      activeDropdown?.type === 'imageCount' && activeDropdown.nodeId === node.id
                        ? null
                        : { nodeId: node.id, type: 'imageCount' },
                    );
                  }}
                  className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] border ${
                    theme === 'dark'
                      ? 'bg-zinc-800/50 hover:bg-zinc-800 text-zinc-400 border-zinc-700/50'
                      : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-600 border-zinc-300'
                  }`}
                >
                  ×{node.settings?.imageCount || 1}
                </button>
                {activeDropdown?.nodeId === node.id && activeDropdown.type === 'imageCount' && (
                  <div
                    className={`absolute bottom-full right-0 mb-1 w-16 rounded-lg shadow-xl p-1 z-[60] border ${
                      theme === 'dark' ? 'bg-[#18181b] border-zinc-700' : 'bg-white border-zinc-200'
                    }`}
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <button
                        key={n}
                        onClick={() => {
                          updateNodeSettings(node.id, { imageCount: n });
                          setActiveDropdown(null);
                        }}
                        className={`w-full text-center py-1 text-[10px] rounded ${
                          theme === 'dark'
                            ? 'text-zinc-300 hover:bg-zinc-800'
                            : 'text-zinc-700 hover:bg-zinc-100'
                        } ${(node.settings?.imageCount || 1) === n ? (theme === 'dark' ? 'bg-zinc-800' : 'bg-zinc-100') : ''}`}
                      >
                        ×{n}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            (() => {
              const currentModel = apiConfigsMap.get(node.settings?.model);
              const isMidjourney =
                currentModel &&
                (currentModel.id.includes('mj') ||
                  currentModel.provider.toLowerCase().includes('midjourney'));
              return !isMidjourney ? (
                <>
                  <div className="relative">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveDropdown(
                          activeDropdown?.type === 'duration' && activeDropdown.nodeId === node.id
                            ? null
                            : { nodeId: node.id, type: 'duration' },
                        );
                      }}
                      className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] border ${
                        theme === 'dark'
                          ? 'bg-zinc-800/50 hover:bg-zinc-800 text-zinc-400 border-zinc-700/50'
                          : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-600 border-zinc-300'
                      }`}
                    >
                      {genVideoSettings?.duration || '5s'}
                    </button>
                    {activeDropdown?.nodeId === node.id && activeDropdown.type === 'duration' && (
                      <div
                        className={`absolute bottom-full left-1/2 -translate-x-1/2 mb-1 w-20 rounded-lg shadow-xl p-1 z-[60] border ${
                          theme === 'dark'
                            ? 'bg-[#18181b] border-zinc-700'
                            : 'bg-white border-zinc-200'
                        }`}
                        onMouseDown={(e) => e.stopPropagation()}
                      >
                        {(
                          apiConfigs.find((c) => c.id === node.settings?.model)?.durations || [
                            '5s',
                            '10s',
                          ]
                        ).map((d) => (
                          <button
                            key={d}
                            onClick={() => {
                              updateNodeSettings(node.id, { duration: d });
                              setActiveDropdown(null);
                            }}
                            className={`w-full text-center py-1 text-[10px] rounded ${
                              theme === 'dark'
                                ? 'text-zinc-300 hover:bg-zinc-800'
                                : 'text-zinc-700 hover:bg-zinc-100'
                            }`}
                          >
                            {d}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {node.type === 'gen-video' && node.settings?.model === 'sora-2' && (
                    <label
                      className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] border cursor-pointer transition-colors ${
                        theme === 'dark'
                          ? node.settings?.isHD
                            ? 'bg-blue-600/30 border-blue-500 text-blue-300'
                            : 'bg-zinc-800/50 hover:bg-zinc-800 text-zinc-400 border-zinc-700/50'
                          : node.settings?.isHD
                            ? 'bg-blue-500/30 border-blue-400 text-blue-700'
                            : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-600 border-zinc-300'
                      }`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={node.settings?.isHD || false}
                        onChange={(e) => {
                          e.stopPropagation();
                          updateNodeSettings(node.id, { isHD: e.target.checked });
                        }}
                        className="w-3 h-3 cursor-pointer"
                        onMouseDown={(e) => e.stopPropagation()}
                      />
                      <span>HD</span>
                    </label>
                  )}
                  {node.type === 'gen-video' &&
                    (() => {
                      const currentModel = apiConfigsMap.get(node.settings?.model);
                      const isVeo31 = currentModel?.modelName === 'veo3.1';
                      if (!isVeo31) return null;
                      return (
                        <label
                          className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] border cursor-pointer transition-colors ${
                            theme === 'dark'
                              ? node.settings?.veoFramesMode
                                ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200'
                                : 'bg-zinc-800/50 hover:bg-zinc-800 text-zinc-400 border-zinc-700/50'
                              : node.settings?.veoFramesMode
                                ? 'bg-emerald-500/20 border-emerald-300 text-emerald-700'
                                : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-600 border-zinc-300'
                          }`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={node.settings?.veoFramesMode || false}
                            onChange={(e) => {
                              e.stopPropagation();
                              updateNodeSettings(node.id, { veoFramesMode: e.target.checked });
                            }}
                            className="w-3 h-3 cursor-pointer"
                            onMouseDown={(e) => e.stopPropagation()}
                          />
                          <span>首尾帧</span>
                        </label>
                      );
                    })()}
                  {/* 视频生成数量选择器 */}
                  <div className="relative">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveDropdown(
                          activeDropdown?.type === 'videoCount' && activeDropdown.nodeId === node.id
                            ? null
                            : { nodeId: node.id, type: 'videoCount' },
                        );
                      }}
                      className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] border ${
                        theme === 'dark'
                          ? 'bg-zinc-800/50 hover:bg-zinc-800 text-zinc-400 border-zinc-700/50'
                          : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-600 border-zinc-300'
                      }`}
                    >
                      ×{(node.settings as any)?.videoCount || 1}
                    </button>
                    {activeDropdown?.nodeId === node.id && activeDropdown.type === 'videoCount' && (
                      <div
                        className={`absolute bottom-full right-0 mb-1 w-16 rounded-lg shadow-xl p-1 z-[60] border ${
                          theme === 'dark'
                            ? 'bg-[#18181b] border-zinc-700'
                            : 'bg-white border-zinc-200'
                        }`}
                        onMouseDown={(e) => e.stopPropagation()}
                      >
                        {[1, 2, 3, 4].map((n) => (
                          <button
                            key={n}
                            onClick={() => {
                              updateNodeSettings(node.id, { videoCount: n } as any);
                              setActiveDropdown(null);
                            }}
                            className={`w-full text-center py-1 text-[10px] rounded ${
                              theme === 'dark'
                                ? 'text-zinc-300 hover:bg-zinc-800'
                                : 'text-zinc-700 hover:bg-zinc-100'
                            } ${((node.settings as any)?.videoCount || 1) === n ? (theme === 'dark' ? 'bg-zinc-800' : 'bg-zinc-100') : ''}`}
                          >
                            ×{n}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : null;
            })()
          )}
        </div>
        <button
          onClick={() => {
            const basePrompt =
              node.type === 'gen-image'
                ? node.settings?.prompt || ''
                : node.settings?.videoPrompt || '';
            const connectedTexts = getConnectedTextNodes(node.id);
            const finalPrompt =
              connectedTexts.length > 0
                ? connectedTexts.join(' ') + (basePrompt ? ' ' + basePrompt : '')
                : basePrompt;
            const count =
              node.type === 'gen-image'
                ? node.settings?.imageCount || 1
                : node.settings?.videoCount || 1;
            for (let i = 0; i < count; i++) {
              startGeneration(
                finalPrompt,
                node.type === 'gen-image' ? 'image' : 'video',
                connectedImages,
                node.id,
              );
            }
          }}
          className="bg-blue-600 hover:bg-blue-500 text-white p-1.5 rounded-md shadow-lg active:scale-95 transition-transform shrink-0"
          title="生成"
        >
          <Play size={12} fill="currentColor" />
        </button>
      </div>
    </div>
  );
};
