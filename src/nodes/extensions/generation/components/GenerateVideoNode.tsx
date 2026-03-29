import { FileVideo } from 'lucide-react';
import type { GraphNode, GraphNodeByType } from '../../../../domains/types/graphTypes';
import type { GenerateVideoSettings } from '../../../types';
import type { HistoryItem } from '../../../../domains/types/historyTypes';
import type { ApiConfig } from '../../../../stores/apiConfigStore';
import { formatApiConfigLabel } from '../../../../utils/apiConfigLabel';

import { useModelUsageStore, sortModelsByUsage } from '../../../../stores/modelUsageStore';
import { useMemo } from 'react';

type Updater<T> = T | ((prev: T) => T);
type NodeAction = (...args: unknown[]) => void;

type GenerateVideoNodeProps = {
  node: GraphNodeByType<'generate-character-video' | 'generate-scene-video'>;
  theme: string;
  getConnectedSourceNodeByType: (nodeId: string, types: string | string[]) => GraphNode | null;
  apiConfigs: ApiConfig[];
  apiConfigsMap: Map<string, ApiConfig>;
  setSettingsOpen: (value: boolean) => void;
  updateNodeSettings: (nodeId: string, updates: Partial<GenerateVideoSettings>) => void;
  startGeneration: NodeAction;
  setHistory: (updater: Updater<HistoryItem[]>) => void;
  setLightboxItem: NodeAction;
  setLightboxOpen: (value: boolean) => void;
  screenToWorld: (x: number, y: number) => { x: number; y: number };
  addNode: NodeAction;
};

export const GenerateVideoNode = ({
  node,
  theme,
  getConnectedSourceNodeByType,
  apiConfigs,
  apiConfigsMap,
  setSettingsOpen,
  updateNodeSettings,
  startGeneration,
  setHistory,
  setLightboxItem,
  setLightboxOpen,
  screenToWorld,
  addNode,
}: GenerateVideoNodeProps) => {
  const { usageCounts } = useModelUsageStore();

  const baseModelList =
    apiConfigs && apiConfigs.length > 0
      ? apiConfigs
      : Array.from(apiConfigsMap?.values ? apiConfigsMap.values() : []);

  const modelList = useMemo(() => {
    return sortModelsByUsage(baseModelList, usageCounts);
  }, [baseModelList, usageCounts]);
  return (
    <div
      className={`relative w-full h-full flex flex-col transition-colors pointer-events-auto ${
        theme === 'dark' ? 'bg-zinc-900/80' : 'bg-zinc-100'
      }`}
    >
      {(() => {
        const isCharacter = node.type === 'generate-character-video';

        // 从连接的描述节点获取提示词
        const descriptionNode = getConnectedSourceNodeByType(
          node.id,
          isCharacter ? 'character-description' : 'scene-description',
        ) as GraphNodeByType<'character-description' | 'scene-description'> | null;

        // 从连接的图片生成节点获取选中的图片URL（Image-to-Video模式）
        const imageNode = getConnectedSourceNodeByType(
          node.id,
          isCharacter ? 'generate-character-image' : 'generate-scene-image',
        ) as GraphNodeByType<'generate-character-image' | 'generate-scene-image'> | null;

        const selectedImageUrl =
          imageNode?.settings?.selectedImageIndex !== null &&
          imageNode?.settings?.selectedImageIndex !== undefined
            ? imageNode.settings?.imageUrls?.[imageNode.settings.selectedImageIndex] ||
              imageNode.settings?.imageUrl ||
              imageNode.content
            : null;

        const videoPrompt = node.settings?.videoPrompt || descriptionNode?.settings?.prompt || '';

        // 显示Image-to-Video模式提示
        const isImageToVideoMode = selectedImageUrl !== null;

        return (
          <>
            <div
              className={`flex items-center gap-1.5 px-3 py-2 border-b text-xs font-semibold shrink-0 ${
                theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'
              }`}
            >
              <FileVideo size={12} className="text-green-500" />
              <span>{isCharacter ? '生成角色视频' : '生成场景视频'}</span>
            </div>

            <div className="flex-1 flex flex-col gap-3 p-3 overflow-y-auto min-h-0">
              {/* 引用参考图提示和缩略图 */}
              {(() => {
                const referenceImages = (node.settings?.referenceImages ||
                  descriptionNode?.settings?.referenceImages ||
                  []) as string[];
                const hasRefImages = referenceImages && referenceImages.length > 0;
                return hasRefImages ? (
                  <div
                    className={`flex flex-col gap-2 px-2 py-2 rounded text-[10px] ${
                      theme === 'dark'
                        ? 'bg-green-900/30 border border-green-700'
                        : 'bg-green-50 border border-green-200'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-green-500">✅</span>
                      <span className={theme === 'dark' ? 'text-green-400' : 'text-green-700'}>
                        引用图片成功 ({referenceImages.length}张)
                      </span>
                    </div>
                    <div className="flex gap-2 overflow-x-auto">
                      {referenceImages.slice(0, 4).map((img, idx) => (
                        <div
                          key={idx}
                          className="relative w-16 h-16 flex-shrink-0 rounded overflow-hidden border border-green-500"
                        >
                          <img
                            src={img}
                            alt={`Reference ${idx + 1}`}
                            className="w-full h-full object-cover"
                            onMouseDown={(e) => e.stopPropagation()}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null;
              })()}

              {/* 模型选择 */}
              <div>
                <label className="text-[10px] block mb-1 text-zinc-500">选择模型</label>
                <select
                  value={node.settings?.model || 'sora-2'}
                  onChange={(e) => updateNodeSettings(node.id, { model: e.target.value })}
                  className={`w-full px-2 py-1 rounded text-xs border ${
                    theme === 'dark'
                      ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                      : 'bg-white border-zinc-300 text-zinc-800'
                  }`}
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  {modelList
                    .filter((c) => c.type === 'Video')
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {formatApiConfigLabel(c)}
                      </option>
                    ))}
                </select>
              </div>

              {/* 时长选择 */}
              <div>
                <label className="text-[10px] block mb-1 text-zinc-500">时长</label>
                <select
                  value={node.settings?.duration || '15s'}
                  onChange={(e) => updateNodeSettings(node.id, { duration: e.target.value })}
                  className={`w-full px-2 py-1 rounded text-xs border ${
                    theme === 'dark'
                      ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                      : 'bg-white border-zinc-300 text-zinc-800'
                  }`}
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  <option value="5s">5秒</option>
                  <option value="10s">10秒</option>
                  <option value="15s">15秒</option>
                </select>
              </div>

              {/* 比例选择 */}
              <div>
                <label className="text-[10px] block mb-1 text-zinc-500">比例</label>
                <select
                  value={node.settings?.ratio || '16:9'}
                  onChange={(e) => updateNodeSettings(node.id, { ratio: e.target.value })}
                  className={`w-full px-2 py-1 rounded text-xs border ${
                    theme === 'dark'
                      ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                      : 'bg-white border-zinc-300 text-zinc-800'
                  }`}
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  <option value="16:9">16:9</option>
                  <option value="9:16">9:16</option>
                  <option value="1:1">1:1</option>
                </select>
              </div>

              {/* 提示词 */}
              <div>
                <label className="text-[10px] block mb-1 text-zinc-500">提示词</label>
                <textarea
                  value={videoPrompt}
                  onChange={(e) => updateNodeSettings(node.id, { videoPrompt: e.target.value })}
                  placeholder="输入视频生成提示词..."
                  className={`w-full h-20 resize-none outline-none text-sm p-2 rounded border ${
                    theme === 'dark'
                      ? 'bg-zinc-800 border-zinc-700 text-zinc-200 placeholder-zinc-500'
                      : 'bg-white border-zinc-300 text-zinc-800 placeholder-zinc-400'
                  }`}
                  onMouseDown={(e) => e.stopPropagation()}
                />
              </div>

              {/* 预览区域 - 支持双击打开和右键发送到画布 */}
              {node.settings?.videoUrl || node.content ? (
                <div
                  className="relative w-full aspect-video bg-black rounded-lg overflow-hidden cursor-pointer"
                  onDoubleClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    // 双击打开大图预览
                    const videoUrl = node.settings?.videoUrl || node.content;
                    setLightboxItem({
                      id: `preview-video-${node.id}`,
                      url: videoUrl,
                      type: 'video',
                    });
                    setLightboxOpen(true);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    // 右键发送到画布
                    const videoUrl = node.settings?.videoUrl || node.content;
                    const world = screenToWorld(e.clientX, e.clientY);
                    const dims = { w: 400, h: 300 };
                    addNode('video-input', world.x, world.y, null, videoUrl, dims);
                    console.log('[右键菜单] 已发送视频到画布:', videoUrl);
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  <video
                    src={node.settings?.videoUrl || node.content}
                    controls
                    className="w-full h-full object-contain"
                    onMouseDown={(e) => e.stopPropagation()}
                  />
                </div>
              ) : (
                <div
                  className={`w-full aspect-video rounded border-2 border-dashed flex items-center justify-center ${
                    theme === 'dark' ? 'border-zinc-700' : 'border-zinc-300'
                  }`}
                >
                  <span
                    className={`text-sm ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-500'}`}
                  >
                    点击"生成"按钮开始生成
                  </span>
                </div>
              )}

              {/* 进度条显示 */}
              {node.settings?.isGenerating && (
                <div className="mb-2">
                  <div className="text-[10px] mb-1 text-zinc-500">正在生成视频...</div>
                  <div
                    className={`w-full h-1.5 rounded-full overflow-hidden ${
                      theme === 'dark' ? 'bg-zinc-800' : 'bg-zinc-200'
                    }`}
                  >
                    <div
                      className="h-full bg-blue-500 transition-all duration-300"
                      style={{ width: `${node.settings?.progress || 0}%` }}
                    />
                  </div>
                  <div className="text-[10px] text-zinc-500 mt-1">
                    {node.settings?.progress || 0}% 完成
                  </div>
                </div>
              )}

              {/* 错误显示 */}
              {node.settings?.error && (
                <div className="text-[10px] text-red-500">{node.settings.error}</div>
              )}
            </div>

            <div className="px-3 py-2 border-t shrink-0">
              <button
                className={`w-full py-2 rounded text-xs font-medium transition-colors ${
                  node.settings?.isGenerating
                    ? 'bg-zinc-400 cursor-not-allowed text-white'
                    : theme === 'dark'
                      ? 'bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 text-white'
                      : 'bg-green-600 hover:bg-green-500 text-white'
                }`}
                disabled={node.settings?.isGenerating}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={async () => {
                  const { videoPrompt, model, duration, ratio } = node.settings;

                  // 检查是否有选中的图片（Image-to-Video模式）
                  const selectedImageUrl =
                    imageNode?.settings?.selectedImageIndex !== null &&
                    imageNode?.settings?.selectedImageIndex !== undefined
                      ? imageNode.settings?.imageUrls?.[imageNode.settings.selectedImageIndex] ||
                        imageNode.settings?.imageUrl ||
                        imageNode.content
                      : null;

                  // 如果没有选中图片且没有提示词，则提示
                  if (!selectedImageUrl && (!videoPrompt || videoPrompt.trim().length === 0)) {
                    alert('请先输入提示词或在上方图片生成节点中选中一张图片');
                    return;
                  }

                  // 获取API配置
                  const apiConfig = apiConfigsMap.get(model || 'sora-2');
                  if (!apiConfig) {
                    alert('未找到模型配置');
                    return;
                  }

                  // 更新节点状态
                  updateNodeSettings(node.id, {
                    isGenerating: true,
                    error: null,
                    progress: 0,
                  });

                  try {
                    console.log(
                      '[Sora 2 视频生成] 开始生成，模型:',
                      model,
                      '提示词:',
                      videoPrompt?.substring(0, 50),
                    );

                    // 确定输入源：优先使用选中的图片，其次使用参考图
                    let sourceImages: string[] = [];
                    if (selectedImageUrl) {
                      sourceImages = [selectedImageUrl];
                      console.log(
                        '[Sora 2 视频生成] Image-to-Video模式：使用选中的图片:',
                        selectedImageUrl.substring(0, 50),
                      );
                    } else {
                      // Text-to-Video模式：使用参考图（如果有）
                      const referenceImages =
                        node.settings?.referenceImages ||
                        descriptionNode?.settings?.referenceImages ||
                        [];
                      if (referenceImages.length > 0) {
                        sourceImages = [referenceImages[0]];
                        console.log('[Sora 2 视频生成] Text-to-Video模式：使用参考图');
                      } else {
                        console.log('[Sora 2 视频生成] Text-to-Video模式：纯文本生成');
                      }
                    }

                    // 复用通用视频生成接口 startGeneration
                    await startGeneration(videoPrompt || '', 'video', sourceImages, node.id, {
                      model: model || 'sora-2',
                      ratio: ratio || '16:9',
                      resolution: 'Auto',
                      duration: duration || '15s',
                      isHD: node.settings?.isHD || false,
                    });

                    console.log('[Sora 2 视频生成] 已调用通用接口 startGeneration，等待结果...');
                  } catch (error) {
                    const message = error instanceof Error ? error.message : String(error);
                    console.error('[Sora 2 视频生成] 失败:', error);
                    updateNodeSettings(node.id, {
                      isGenerating: false,
                      progress: 0,
                      error: message,
                    });

                    // 添加失败记录到历史
                    setHistory((prev) => {
                      const newHistory = [
                        ...prev,
                        {
                          id: `history-${crypto.randomUUID()}`,
                          type: 'video',
                          prompt: videoPrompt,
                          error: message,
                          status: 'failed',
                          progress: 0,
                          modelId: model,
                          timestamp: Date.now(),
                        },
                      ];
                      return newHistory;
                    });

                    alert(`生成失败: ${message}`);
                  }
                }}
              >
                {node.settings?.isGenerating ? '生成中...' : '生成视频'}
              </button>
            </div>
          </>
        );
      })()}
    </div>
  );
};
