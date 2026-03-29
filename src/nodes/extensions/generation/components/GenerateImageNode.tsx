import { FileText } from 'lucide-react';
import type { GraphNode, GraphNodeByType } from '../../../../domains/types/graphTypes';
import type { GenerateImageSettings } from '../../../types';
import type { ApiConfig } from '../../../../stores/apiConfigStore';
import { formatApiConfigLabel } from '../../../../utils/apiConfigLabel';

import { useModelUsageStore, sortModelsByUsage } from '../../../../stores/modelUsageStore';
import { useMemo } from 'react';

type NodeAction = (...args: unknown[]) => void;

type GenerateImageNodeProps = {
  node: GraphNodeByType<'generate-character-image' | 'generate-scene-image'>;
  theme: string;
  apiConfigs: ApiConfig[];
  apiConfigsMap: Map<string, ApiConfig>;
  getUpstreamNodeByType: (
    nodeId: string,
    types: string | string[],
    maxDepth?: number,
  ) => GraphNode | null;
  setSettingsOpen: (value: boolean) => void;
  updateNodeSettings: (nodeId: string, updates: Partial<GenerateImageSettings>) => void;
  filterScenePrompt: (prompt: string) => string;
  filterCharacterPrompt: (prompt: string) => string;
  startGeneration: NodeAction;
  setLightboxItem: NodeAction;
  setLightboxOpen: (value: boolean) => void;
  screenToWorld: (x: number, y: number) => { x: number; y: number };
  addNode: NodeAction;
};

export const GenerateImageNode = ({
  node,
  theme,
  apiConfigs,
  apiConfigsMap,
  getUpstreamNodeByType,
  setSettingsOpen,
  updateNodeSettings,
  filterScenePrompt,
  filterCharacterPrompt,
  startGeneration,
  setLightboxItem,
  setLightboxOpen,
  screenToWorld,
  addNode,
}: GenerateImageNodeProps) => {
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
      <div
        className={`flex items-center gap-1.5 px-3 py-2 border-b text-xs font-semibold shrink-0 ${
          theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'
        }`}
      >
        <FileText size={12} className="text-blue-500" />
        <span>{node.type === 'generate-character-image' ? '生成角色图片' : '生成场景图片'}</span>
      </div>

      <div className="flex-1 flex flex-col gap-3 p-3 overflow-y-auto min-h-0">
        {/* 大模型选择 - 用于提示词过滤 */}
        {(() => {
          // 从上游节点获取模型选择（extract-characters-scenes节点）
          const extractNode = getUpstreamNodeByType(
            node.id,
            'extract-characters-scenes',
            2,
          ) as GraphNodeByType<'extract-characters-scenes'> | null;

          const defaultChatModel = extractNode?.settings?.model || '';
          const isSceneImage = node.type === 'generate-scene-image';

          return (
            <div>
              <label className="text-[10px] block mb-1 text-zinc-500">
                {isSceneImage
                  ? '大模型选择（用于过滤人物、字符描述）'
                  : '大模型选择（用于提示词过滤）'}
              </label>
              <select
                value={node.settings?.chatModel || defaultChatModel}
                onChange={(e) => updateNodeSettings(node.id, { chatModel: e.target.value })}
                className={`w-full px-2 py-1 rounded text-xs border ${
                  theme === 'dark'
                    ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                    : 'bg-white border-zinc-300 text-zinc-800'
                }`}
                onMouseDown={(e) => e.stopPropagation()}
              >
                <option value="">选择大模型（可选）</option>
                {modelList
                  .filter((c) => c.type === 'Chat')
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {formatApiConfigLabel(c)}
                    </option>
                  ))}
              </select>
            </div>
          );
        })()}

        {/* 模型选择 */}
        <div>
          <label className="text-[10px] block mb-1 text-zinc-500">选择模型</label>
          <select
            value={node.settings?.model || ''}
            onChange={(e) => updateNodeSettings(node.id, { model: e.target.value })}
            className={`w-full px-2 py-1 rounded text-xs border ${
              theme === 'dark'
                ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                : 'bg-white border-zinc-300 text-zinc-800'
            }`}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <option value="">选择模型</option>
            {modelList
              .filter((c) => c.type === 'Image')
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {formatApiConfigLabel(c)}
                </option>
              ))}
          </select>
        </div>

        {/* 参考图引用标识 - 只有当referenceImages有值时才显示 */}
        {(() => {
          const hasRefImages =
            node.settings?.referenceImages &&
            Array.isArray(node.settings.referenceImages) &&
            node.settings.referenceImages.length > 0;
          return hasRefImages ? (
            <div
              className={`flex items-center gap-1.5 px-2 py-1 rounded text-[10px] ${
                theme === 'dark'
                  ? 'bg-green-900/30 border border-green-700'
                  : 'bg-green-50 border border-green-200'
              }`}
            >
              <span className="text-green-500">✅</span>
              <span className={theme === 'dark' ? 'text-green-400' : 'text-green-700'}>
                引用图片成功 ({node.settings.referenceImages.length}张)
              </span>
            </div>
          ) : null;
        })()}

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
            <option value="1:4">1:4</option>
            <option value="1:8">1:8</option>
            <option value="4:1">4:1</option>
            <option value="8:1">8:1</option>
          </select>
        </div>

        {/* 提示词 */}
        <div>
          <label className="text-[10px] block mb-1 text-zinc-500">提示词</label>
          <textarea
            value={node.settings?.prompt || ''}
            onChange={(e) => updateNodeSettings(node.id, { prompt: e.target.value })}
            placeholder="输入图片生成提示词..."
            className={`w-full h-20 resize-none outline-none text-sm p-2 rounded border ${
              theme === 'dark'
                ? 'bg-zinc-800 border-zinc-700 text-zinc-200 placeholder-zinc-500'
                : 'bg-white border-zinc-300 text-zinc-800 placeholder-zinc-400'
            }`}
            onMouseDown={(e) => e.stopPropagation()}
          />
        </div>

        {/* 预览区域 - 支持多图显示（grid布局），复用AI绘图预览窗口逻辑 */}
        {(() => {
          const imageUrls = (node.settings?.imageUrls ||
            (node.settings?.imageUrl || node.content
              ? [node.settings?.imageUrl || node.content]
              : [])) as string[];
          const selectedImageIndex = node.settings?.selectedImageIndex ?? null;

          return imageUrls.length > 0 ? (
            <div className="relative w-full">
              {imageUrls.length > 1 ? (
                <div className="grid grid-cols-2 gap-2">
                  {imageUrls.map((url, idx) => (
                    <div
                      key={idx}
                      className={`relative aspect-square bg-black rounded-lg overflow-hidden cursor-pointer transition-all ${
                        selectedImageIndex === idx
                          ? 'ring-2 ring-blue-500 ring-offset-2'
                          : 'hover:ring-1 hover:ring-zinc-400'
                      }`}
                      onClick={(e) => {
                        e.stopPropagation();
                        const newIndex = selectedImageIndex === idx ? null : idx;
                        updateNodeSettings(node.id, { selectedImageIndex: newIndex });
                      }}
                      onDoubleClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        // 双击打开大图预览
                        setLightboxItem({
                          id: `preview-${node.id}-${idx}`,
                          url: url,
                          type: 'image',
                          mjImages: imageUrls,
                          selectedMjImageIndex: idx,
                        });
                        setLightboxOpen(true);
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        // 右键发送到画布
                        const world = screenToWorld(e.clientX, e.clientY);
                        const dims = { w: 400, h: 300 };
                        addNode('input-image', world.x, world.y, null, url, dims);
                        console.log('[右键菜单] 已发送图片到画布:', url);
                      }}
                      onMouseDown={(e) => e.stopPropagation()}
                    >
                      <img
                        src={url}
                        alt={`Generated ${node.type === 'generate-character-image' ? 'character' : 'scene'} ${idx + 1}`}
                        className="w-full h-full object-contain"
                      />
                      <div className="absolute top-1 left-1 bg-black/50 text-white text-[10px] px-1 py-0.5 rounded">
                        {idx + 1}/{imageUrls.length}
                      </div>
                      {selectedImageIndex === idx && (
                        <div className="absolute top-1 right-1 bg-blue-500 text-white text-[10px] px-1 py-0.5 rounded">
                          ✓ 已选中
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div
                  className="relative w-full aspect-video bg-black rounded-lg overflow-hidden cursor-pointer"
                  onDoubleClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    // 双击打开大图预览
                    setLightboxItem({ id: `preview-${node.id}`, url: imageUrls[0], type: 'image' });
                    setLightboxOpen(true);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    // 右键发送到画布
                    const world = screenToWorld(e.clientX, e.clientY);
                    const dims = { w: 400, h: 300 };
                    addNode('input-image', world.x, world.y, null, imageUrls[0], dims);
                    console.log('[右键菜单] 已发送图片到画布:', imageUrls[0]);
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  <img
                    src={imageUrls[0]}
                    alt={`Generated ${node.type === 'generate-character-image' ? 'character' : 'scene'}`}
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
              {imageUrls.length > 1 && (
                <div
                  className={`mt-2 px-2 py-1 rounded text-[10px] ${
                    theme === 'dark'
                      ? 'bg-zinc-800/50 border border-zinc-700'
                      : 'bg-zinc-100 border border-zinc-300'
                  }`}
                >
                  <span className={theme === 'dark' ? 'text-zinc-400' : 'text-zinc-600'}>
                    💡
                    请选择一张图片用于生成视频，不选则默认文生视频（右键图片可发送到画布，双击打开大图）
                  </span>
                </div>
              )}
              {selectedImageIndex !== null && imageUrls[selectedImageIndex] && (
                <div
                  className={`mt-2 px-2 py-1 rounded text-[10px] ${
                    theme === 'dark'
                      ? 'bg-blue-900/30 border border-blue-700'
                      : 'bg-blue-50 border border-blue-200'
                  }`}
                >
                  <span className={theme === 'dark' ? 'text-blue-400' : 'text-blue-700'}>
                    📷 已选中图片 {selectedImageIndex + 1}，将用于视频生成
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div
              className={`w-full aspect-video rounded border-2 border-dashed flex items-center justify-center ${
                theme === 'dark' ? 'border-zinc-700' : 'border-zinc-300'
              }`}
            >
              <span className={`text-sm ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-500'}`}>
                点击"生成"按钮开始生成
              </span>
            </div>
          );
        })()}

        {/* 进度条显示 */}
        {node.settings?.isGenerating && (
          <div className="mb-2">
            <div className="text-[10px] mb-1 text-zinc-500">正在生成图片...</div>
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
                ? 'bg-blue-600 hover:bg-blue-500 text-white'
                : 'bg-blue-500 hover:bg-blue-600 text-white'
          }`}
          disabled={node.settings?.isGenerating}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={async () => {
            const { prompt, model, ratio, resolution, referenceImages } = node.settings;
            const isSceneImage = node.type === 'generate-scene-image';

            if (!prompt || prompt.trim().length === 0) {
              alert('请先输入提示词');
              return;
            }

            // 获取API配置
            const apiConfig = apiConfigsMap.get(model || '');
            if (!apiConfig) {
              alert('请先选择模型');
              return;
            }

            // 更新节点状态
            updateNodeSettings(node.id, {
              isGenerating: true,
              error: null,
              progress: 5,
            });

            try {
              console.log(
                `[生成${isSceneImage ? '场景' : '角色'}图片] 开始生成，模型:`,
                model,
                '比例:',
                ratio,
              );

              // 过滤提示词
              // 使用节点设置中的chatModel，如果没有则使用默认的Chat模型
              const chatModelForFilter =
                node.settings?.chatModel || apiConfigs.find((c) => c.type === 'Chat')?.id;
              let filteredPrompt = prompt;
              if (chatModelForFilter) {
                try {
                  if (isSceneImage) {
                    // 场景图片：过滤掉人物、字符描述
                    filteredPrompt = await filterScenePrompt(prompt);
                    console.log('[生成场景图片] 过滤后的提示词:', filteredPrompt);
                  } else {
                    // 角色图片：过滤提示词，确保白色背景
                    filteredPrompt = await filterCharacterPrompt(prompt);
                    console.log('[生成角色图片] 过滤后的提示词:', filteredPrompt);
                  }
                } catch (e) {
                  console.warn('提示词过滤失败，使用原始提示词:', e);
                }
              }

              // 准备参考图
              const sourceImages =
                referenceImages && referenceImages.length > 0 ? referenceImages : [];

              // 使用通用的 startGeneration 函数
              await startGeneration(filteredPrompt, 'image', sourceImages, node.id, {
                model: model,
                ratio: ratio || '16:9',
                resolution: resolution || 'Auto',
              });

              console.log(
                `[生成${isSceneImage ? '场景' : '角色'}图片] 已调用通用接口 startGeneration`,
              );
            } catch (error) {
              console.error(`[生成${isSceneImage ? '场景' : '角色'}图片] 失败:`, error);
              updateNodeSettings(node.id, {
                isGenerating: false,
                progress: 0,
                error: error.message,
              });

              alert(`生成失败: ${error.message}`);
            }
          }}
        >
          {node.settings?.isGenerating
            ? '生成中...'
            : node.type === 'generate-scene-image'
              ? '生成场景图片'
              : '生成角色图片'}
        </button>
      </div>
    </div>
  );
};
