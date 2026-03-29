import { FileText } from 'lucide-react';
import { requestBackendTextCompletion } from '../../../../api/text';
import type {
  GraphConnection,
  GraphNode,
  GraphNodeByType,
} from '../../../../domains/types/graphTypes';
import type { DescriptionSettings } from '../../../types';
import { buildGraphConnection, buildGraphNode } from '../../../../domains/graph/graphAdapter';
import type { ApiConfig } from '../../../../stores/apiConfigStore';

type Updater<T> = T | ((prev: T) => T);

type DescriptionNodeProps = {
  node: GraphNodeByType<'character-description' | 'scene-description'>;
  theme: string;
  apiConfigs: ApiConfig[];
  updateNodeSettings: (nodeId: string, updates: Partial<DescriptionSettings>) => void;
  setSettingsOpen: (value: boolean) => void;
  setNodes: (updater: Updater<GraphNode[]>) => void;
  setConnections: (updater: Updater<GraphConnection[]>) => void;
  filterScenePrompt: (prompt: string) => string;
  filterCharacterPrompt: (prompt: string) => string;
  getStylePrefix: (style: string) => string;
};

export const DescriptionNode = ({
  node,
  theme,
  apiConfigs,
  updateNodeSettings,
  setSettingsOpen,
  setNodes,
  setConnections,
  filterScenePrompt,
  filterCharacterPrompt,
  getStylePrefix,
}: DescriptionNodeProps) => {
  return (
    <div
      className={`relative w-full h-full flex flex-col transition-colors pointer-events-auto ${
        theme === 'dark' ? 'bg-zinc-900/80' : 'bg-zinc-100'
      }`}
    >
      {(() => {
        const isCharacter = node.type === 'character-description';
        const title = isCharacter ? '角色描述' : '场景描述';
        const styles = [
          { value: 'none', label: '无' },
          { value: '2d-anime', label: '2D动漫' },
          { value: '3d-anime', label: '3D动漫' },
          { value: 'realistic', label: '写实' },
          { value: 'selfie', label: '自拍' },
          { value: 'news', label: '新闻' },
          { value: 'manga', label: '漫画' },
        ];

        // 默认提示词
        const defaultPrompt = isCharacter
          ? `动漫风格，全身视角，名叫${node.settings?.characterName || '{角色名}'}的${node.settings?.age || '25'}岁左右${node.settings?.gender || '年轻男人'}站在白色背景前，${node.settings?.description || '皮肤因长期处于室内而显得苍白，凌乱的黑色碎发遮住额头，眼神疲惫却透着一股锐利的机智，深灰色瞳孔，上身穿着一件原本华丽但此刻解开扣子、袖口卷起的白色金边军礼服外套，内搭一件普通的深灰色吸汗T恤，下身穿着沾染了少许机油污渍的白色笔挺军裤，脚穿厚重的黑色防滑军靴，身材精瘦结实，气质颓废中带着不羁'}，正在用中文普通话面向镜头做自我介绍，说着：我是${node.settings?.characterName || '{角色名}'}，${node.settings?.role || '这艘船的首席手动推进官，也就是个推杆子的苦力'}`
          : node.settings?.description ||
            `极度奢华的星际战舰舰桥内部，空间广阔如同一座宫殿，四壁装饰着繁复的黄金浮雕与象牙立柱，地面铺着深红色的天鹅绒地毯，巨大的落地舷窗外是深邃星空，中央悬挂着水晶吊灯，操作台被伪装成古典家具的样子，整体色调金碧辉煌，氛围庄严却透着一种不切实际的荒谬感`;

        return (
          <>
            <div
              className={`flex items-center justify-between px-3 py-2 border-b text-xs font-semibold shrink-0 ${
                theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <FileText size={12} className={isCharacter ? 'text-red-500' : 'text-green-500'} />
                <span>{title}</span>
              </div>
              {isCharacter && node.settings?.characterName && (
                <div className="text-[10px] text-zinc-500">角色: {node.settings.characterName}</div>
              )}
            </div>

            <div className="flex-1 flex flex-col gap-2 p-3 overflow-hidden min-h-0">
              {/* 模式切换 - 角色和场景描述节点都显示 */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  className={`px-2 py-1 rounded text-[10px] transition-colors ${
                    (node.settings?.mode || 'video') === 'video'
                      ? 'bg-blue-500 text-white'
                      : theme === 'dark'
                        ? 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                        : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                  }`}
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    const newMode = 'video';
                    const currentPrompt = node.settings?.prompt || defaultPrompt;
                    if (isCharacter) {
                      const newPrompt = currentPrompt.includes('360度')
                        ? currentPrompt
                        : currentPrompt + '，然后缓慢转一圈360度全方位展示身体';
                      updateNodeSettings(node.id, { mode: newMode, prompt: newPrompt });
                    } else {
                      updateNodeSettings(node.id, { mode: newMode });
                    }
                  }}
                >
                  视频模式
                </button>
                <button
                  className={`px-2 py-1 rounded text-[10px] transition-colors ${
                    node.settings?.mode === 'image'
                      ? 'bg-blue-500 text-white'
                      : theme === 'dark'
                        ? 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                        : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                  }`}
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    const newMode = 'image';
                    const currentPrompt = node.settings?.prompt || defaultPrompt;
                    if (isCharacter) {
                      const newPrompt = currentPrompt.replace(
                        /，然后缓慢转一圈360度全方位展示身体/g,
                        '',
                      );
                      updateNodeSettings(node.id, { mode: newMode, prompt: newPrompt });
                    } else {
                      updateNodeSettings(node.id, { mode: newMode });
                    }
                  }}
                >
                  图片模式
                </button>
              </div>

              {/* 提示词输入区域 */}
              <div className="flex-1 flex flex-col gap-1 min-h-0">
                <div className="flex items-center justify-between shrink-0">
                  <span className="text-[10px] text-zinc-500">提示词</span>
                  <div className="flex items-center gap-2">
                    {!isCharacter && (
                      <button
                        className="text-[10px] text-purple-500 hover:text-purple-700"
                        onClick={async (e) => {
                          e.stopPropagation();
                          const currentPrompt = node.settings?.prompt || defaultPrompt;
                          if (!currentPrompt || currentPrompt.trim().length === 0) {
                            alert('请先输入提示词');
                            return;
                          }

                          // 获取大模型配置
                          const chatModelForEnhance =
                            node.settings?.chatModel ||
                            apiConfigs.find((c) => c.type === 'Chat')?.id;
                          if (!chatModelForEnhance) {
                            alert('请先选择大模型');
                            return;
                          }

                          const chatConfig = apiConfigs.find((c) => c.id === chatModelForEnhance);
                          if (!chatConfig) {
                            alert('未找到大模型配置');
                            return;
                          }

                          updateNodeSettings(node.id, { isEnhancing: true });
                          try {
                            const data = await requestBackendTextCompletion({
                              modelId: chatConfig.modelName || chatConfig.id || 'gpt-4o',
                              messages: [
                                {
                                  role: 'system',
                                  content:
                                    '你是一个场景描述增强专家。请根据用户提供的场景描述，增加更多细节，包括环境氛围、光线、材质、色彩、空间布局等，但必须确保不包含任何人物、角色、字符。输出应详细且生动，只包含场景特征描述。',
                                },
                                {
                                  role: 'user',
                                  content: currentPrompt,
                                },
                              ],
                            });

                            const enhanced = (
                              data.text ||
                              data.content ||
                              data.message ||
                              currentPrompt
                            ).trim();

                            // 再次过滤，确保没有人物、字符
                            const filtered = await filterScenePrompt(enhanced);

                            updateNodeSettings(node.id, {
                              prompt: filtered,
                              filteredPrompt: filtered,
                              isEnhancing: false,
                            });
                          } catch (error) {
                            console.error('增强场景描述失败:', error);
                            updateNodeSettings(node.id, { isEnhancing: false });
                            alert('增强场景描述失败，请重试');
                          }
                        }}
                        onMouseDown={(e) => e.stopPropagation()}
                        disabled={node.settings?.isEnhancing}
                      >
                        {node.settings?.isEnhancing ? '增强中...' : '增强场景描述'}
                      </button>
                    )}
                    {isCharacter ? (
                      <button
                        className="text-[10px] text-blue-500 hover:text-blue-700"
                        onClick={async (e) => {
                          e.stopPropagation();
                          const currentPrompt = node.settings?.prompt || defaultPrompt;
                          if (!currentPrompt || currentPrompt.trim().length === 0) {
                            alert('请先输入提示词');
                            return;
                          }
                          updateNodeSettings(node.id, { isFiltering: true });
                          try {
                            const filtered = await filterCharacterPrompt(currentPrompt);
                            updateNodeSettings(node.id, {
                              prompt: filtered,
                              filteredPrompt: filtered,
                              isFiltering: false,
                            });
                          } catch (error) {
                            console.error('过滤提示词失败:', error);
                            updateNodeSettings(node.id, { isFiltering: false });
                            alert('过滤提示词失败，请重试');
                          }
                        }}
                        onMouseDown={(e) => e.stopPropagation()}
                        disabled={node.settings?.isFiltering}
                      >
                        {node.settings?.isFiltering ? '过滤中...' : '过滤提示词'}
                      </button>
                    ) : (
                      <button
                        className="text-[10px] text-blue-500 hover:text-blue-700"
                        onClick={async (e) => {
                          e.stopPropagation();
                          const currentPrompt = node.settings?.prompt || defaultPrompt;
                          if (!currentPrompt || currentPrompt.trim().length === 0) {
                            alert('请先输入提示词');
                            return;
                          }
                          updateNodeSettings(node.id, { isFiltering: true });
                          try {
                            const filtered = await filterScenePrompt(currentPrompt);
                            updateNodeSettings(node.id, {
                              prompt: filtered,
                              filteredPrompt: filtered,
                              isFiltering: false,
                            });
                          } catch (error) {
                            console.error('过滤提示词失败:', error);
                            updateNodeSettings(node.id, { isFiltering: false });
                            alert('过滤提示词失败，请重试');
                          }
                        }}
                        onMouseDown={(e) => e.stopPropagation()}
                        disabled={node.settings?.isFiltering}
                      >
                        {node.settings?.isFiltering ? '过滤中...' : '过滤提示词'}
                      </button>
                    )}
                  </div>
                </div>
                <textarea
                  value={node.settings?.prompt || defaultPrompt}
                  onChange={(e) => updateNodeSettings(node.id, { prompt: e.target.value })}
                  placeholder={`输入${isCharacter ? '角色' : '场景'}描述...`}
                  className={`w-full flex-1 resize-none outline-none text-sm p-2 rounded border ${
                    theme === 'dark'
                      ? 'bg-zinc-800 border-zinc-700 text-zinc-200 placeholder-zinc-500'
                      : 'bg-white border-zinc-300 text-zinc-800 placeholder-zinc-400'
                  }`}
                  style={{
                    minHeight: '100px',
                    maxHeight: '200px',
                    overflowY: 'auto',
                    resize: 'vertical',
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                />
              </div>

              {/* 大模型选择 - 用于增强场景描述和过滤提示词 */}
              {!isCharacter && (
                <div className="shrink-0">
                  <label className="text-[10px] block mb-1 text-zinc-500">
                    大模型选择（用于增强场景描述和过滤提示词）
                  </label>
                  <select
                    value={node.settings?.chatModel || ''}
                    onChange={(e) => updateNodeSettings(node.id, { chatModel: e.target.value })}
                    className={`w-full text-[10px] px-2 py-1 rounded border ${
                      theme === 'dark'
                        ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                        : 'bg-white border-zinc-300 text-zinc-800'
                    }`}
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <option value="">选择大模型（可选）</option>
                    {apiConfigs
                      .filter((c) => c.type === 'Chat')
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.provider}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {/* 模式特定设置 */}
              {(node.settings?.mode || 'video') === 'video' ? (
                <div className="flex flex-col gap-2 shrink-0">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-zinc-500">时长</span>
                      <button
                        className={`px-2 py-1 rounded text-[10px] transition-colors ${
                          node.settings?.duration === '10s'
                            ? 'bg-blue-500 text-white'
                            : theme === 'dark'
                              ? 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                              : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                        }`}
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={() => updateNodeSettings(node.id, { duration: '10s' })}
                      >
                        10s
                      </button>
                      <button
                        className={`px-2 py-1 rounded text-[10px] transition-colors ${
                          node.settings?.duration === '15s'
                            ? 'bg-blue-500 text-white'
                            : theme === 'dark'
                              ? 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                              : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                        }`}
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={() => updateNodeSettings(node.id, { duration: '15s' })}
                      >
                        15s
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-zinc-500">风格</span>
                      <select
                        value={node.settings?.style || 'none'}
                        onChange={(e) => {
                          const newStyle = e.target.value;
                          const stylePrefix = getStylePrefix(newStyle);
                          const currentPrompt = node.settings?.prompt || defaultPrompt;
                          // 更新风格并自动更新提示词前缀
                          const updatedPrompt = currentPrompt.replace(
                            /^[^，]+，/,
                            `${stylePrefix}，`,
                          );
                          updateNodeSettings(node.id, { style: newStyle, prompt: updatedPrompt });
                        }}
                        className={`text-[10px] px-2 py-1 rounded border ${
                          theme === 'dark'
                            ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                            : 'bg-white border-zinc-300 text-zinc-800'
                        }`}
                        onMouseDown={(e) => e.stopPropagation()}
                      >
                        {styles.map((style) => (
                          <option key={style.value} value={style.value}>
                            {style.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* 视频模式下也显示图片生成设置（仅场景描述） */}
                  {!isCharacter && (
                    <div className="flex flex-col gap-2 border-t pt-2 mt-2">
                      <div className="text-[10px] text-zinc-500 mb-1">图片生成设置</div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1">
                          <span className="text-[10px] block mb-1 text-zinc-500">模型</span>
                          <select
                            value={node.settings?.imageModel || ''}
                            onChange={(e) =>
                              updateNodeSettings(node.id, { imageModel: e.target.value })
                            }
                            className={`w-full text-[10px] px-2 py-1 rounded border ${
                              theme === 'dark'
                                ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                                : 'bg-white border-zinc-300 text-zinc-800'
                            }`}
                            onMouseDown={(e) => e.stopPropagation()}
                          >
                            <option value="">选择模型</option>
                            {apiConfigs
                              .filter((c) => c.type === 'Image')
                              .map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.provider}
                                </option>
                              ))}
                          </select>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex-1">
                          <span className="text-[10px] block mb-1 text-zinc-500">比例</span>
                          <select
                            value={node.settings?.imageRatio || '16:9'}
                            onChange={(e) =>
                              updateNodeSettings(node.id, { imageRatio: e.target.value })
                            }
                            className={`w-full text-[10px] px-2 py-1 rounded border ${
                              theme === 'dark'
                                ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                                : 'bg-white border-zinc-300 text-zinc-800'
                            }`}
                            onMouseDown={(e) => e.stopPropagation()}
                          >
                            <option value="auto">Auto</option>
                            <option value="1:1">1:1</option>
                            <option value="16:9">16:9</option>
                            <option value="9:16">9:16</option>
                            <option value="4:3">4:3</option>
                            <option value="3:4">3:4</option>
                            <option value="21:9">21:9</option>
                            <option value="3:2">3:2</option>
                            <option value="2:3">2:3</option>
                          </select>
                        </div>

                        <div className="flex-1">
                          <span className="text-[10px] block mb-1 text-zinc-500">分辨率</span>
                          <select
                            value={node.settings?.imageResolution || '2k'}
                            onChange={(e) =>
                              updateNodeSettings(node.id, { imageResolution: e.target.value })
                            }
                            className={`w-full text-[10px] px-2 py-1 rounded border ${
                              theme === 'dark'
                                ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                                : 'bg-white border-zinc-300 text-zinc-800'
                            }`}
                            onMouseDown={(e) => e.stopPropagation()}
                          >
                            <option value="2k">2K</option>
                            <option value="4k">4K</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-2 shrink-0">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <span className="text-[10px] block mb-1 text-zinc-500">模型</span>
                      <select
                        value={node.settings?.imageModel || ''}
                        onChange={(e) =>
                          updateNodeSettings(node.id, { imageModel: e.target.value })
                        }
                        className={`w-full text-[10px] px-2 py-1 rounded border ${
                          theme === 'dark'
                            ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                            : 'bg-white border-zinc-300 text-zinc-800'
                        }`}
                        onMouseDown={(e) => e.stopPropagation()}
                      >
                        <option value="">选择模型</option>
                        {apiConfigs
                          .filter((c) => c.type === 'Image')
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.provider}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex-1">
                      <span className="text-[10px] block mb-1 text-zinc-500">比例</span>
                      <select
                        value={node.settings?.imageRatio || '16:9'}
                        onChange={(e) =>
                          updateNodeSettings(node.id, { imageRatio: e.target.value })
                        }
                        className={`w-full text-[10px] px-2 py-1 rounded border ${
                          theme === 'dark'
                            ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                            : 'bg-white border-zinc-300 text-zinc-800'
                        }`}
                        onMouseDown={(e) => e.stopPropagation()}
                      >
                        <option value="auto">Auto</option>
                        <option value="1:1">1:1</option>
                        <option value="16:9">16:9</option>
                        <option value="9:16">9:16</option>
                        <option value="4:3">4:3</option>
                        <option value="3:4">3:4</option>
                        <option value="21:9">21:9</option>
                        <option value="3:2">3:2</option>
                        <option value="2:3">2:3</option>
                      </select>
                    </div>

                    <div className="flex-1">
                      <span className="text-[10px] block mb-1 text-zinc-500">分辨率</span>
                      <select
                        value={node.settings?.imageResolution || '2k'}
                        onChange={(e) =>
                          updateNodeSettings(node.id, { imageResolution: e.target.value })
                        }
                        className={`w-full text-[10px] px-2 py-1 rounded border ${
                          theme === 'dark'
                            ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                            : 'bg-white border-zinc-300 text-zinc-800'
                        }`}
                        onMouseDown={(e) => e.stopPropagation()}
                      >
                        <option value="2k">2K</option>
                        <option value="4k">4K</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* 参考图区域 */}
              <div className="mt-2 shrink-0">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] text-zinc-500">参考图</span>
                  <div className="flex items-center gap-1">
                    <button
                      className="text-[10px] text-blue-500 hover:text-blue-700"
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        document.getElementById(`ref-upload-${node.id}`)?.click();
                      }}
                      onMouseDown={(e) => e.stopPropagation()}
                    >
                      + 添加参考图
                    </button>
                    <input
                      id={`ref-upload-${node.id}`}
                      type="file"
                      multiple
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const files = Array.from(e.target.files || []);
                        if (files.length === 0) return;

                        const currentImages = node.settings?.referenceImages || [];
                        const newImages: string[] = [];

                        files.slice(0, 4 - currentImages.length).forEach((file) => {
                          if (file.type.startsWith('image/')) {
                            const reader = new FileReader();
                            reader.onload = (ev) => {
                              const result = ev.target?.result;
                              if (typeof result === 'string') {
                                newImages.push(result);
                              }
                              if (
                                newImages.length === files.slice(0, 4 - currentImages.length).length
                              ) {
                                const updatedImages = [...currentImages, ...newImages];
                                updateNodeSettings(node.id, { referenceImages: updatedImages });
                              }
                            };
                            reader.readAsDataURL(file);
                          }
                        });
                      }}
                    />
                  </div>
                </div>

                <div
                  tabIndex={0}
                  className={`h-20 border rounded overflow-hidden flex items-center justify-center outline-none ${
                    theme === 'dark' ? 'border-zinc-700' : 'border-zinc-300'
                  }`}
                  onClick={(e) => {
                    e.stopPropagation();
                    // 让该区域获得焦点，以便 Ctrl+V 能触发 onPaste
                    e.currentTarget.focus();
                  }}
                  onPaste={(e) => {
                    // 只在参考图区域处理粘贴，避免被全局 paste 逻辑抢走
                    e.preventDefault();
                    e.stopPropagation();
                    const items = Array.from(e.clipboardData?.items || []);
                    const imageItems = items.filter(
                      (it) => it.type && it.type.startsWith('image/'),
                    );
                    if (imageItems.length === 0) return;

                    const currentImages = node.settings?.referenceImages || [];
                    const remaining = Math.max(0, 4 - currentImages.length);
                    const toAdd = imageItems.slice(0, remaining);
                    if (toAdd.length === 0) return;

                    const newImages: string[] = [];
                    toAdd.forEach((item) => {
                      const file = item.getAsFile();
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = (ev) => {
                        const result = ev.target?.result;
                        if (typeof result === 'string') {
                          newImages.push(result);
                        }
                        if (newImages.length === toAdd.length) {
                          updateNodeSettings(node.id, {
                            referenceImages: [...currentImages, ...newImages],
                          });
                        }
                      };
                      reader.readAsDataURL(file);
                    });
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const files = Array.from(e.dataTransfer.files || []);
                    if (files.length === 0) return;

                    const currentImages = node.settings?.referenceImages || [];
                    const newImages: string[] = [];

                    files.slice(0, 4 - currentImages.length).forEach((file) => {
                      if (file.type.startsWith('image/')) {
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                          const result = ev.target?.result;
                          if (typeof result === 'string') {
                            newImages.push(result);
                          }
                          if (
                            newImages.length === files.slice(0, 4 - currentImages.length).length
                          ) {
                            const updatedImages = [...currentImages, ...newImages];
                            updateNodeSettings(node.id, { referenceImages: updatedImages });
                          }
                        };
                        reader.readAsDataURL(file);
                      }
                    });
                  }}
                >
                  {(() => {
                    const referenceImages = (node.settings?.referenceImages || []) as string[];
                    const hasReferenceImage = referenceImages.length > 0;

                    return hasReferenceImage ? (
                      <div className="flex gap-1 overflow-x-auto w-full h-full p-1">
                        {referenceImages.map((src, idx) => (
                          <div key={idx} className="relative w-16 h-16 flex-shrink-0">
                            <img
                              src={src}
                              alt={`Reference ${idx + 1}`}
                              className="w-full h-full object-cover rounded"
                              onMouseDown={(e) => e.stopPropagation()}
                            />
                            <button
                              className="absolute top-0 right-0 bg-red-500 text-white text-[10px] p-0.5 rounded-bl"
                              onClick={(e) => {
                                e.stopPropagation();
                                const newImages = referenceImages.filter((_, i) => i !== idx);
                                updateNodeSettings(node.id, { referenceImages: newImages });
                              }}
                              onMouseDown={(e) => e.stopPropagation()}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center w-full">
                        <span
                          className={`text-xs ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-500'}`}
                        >
                          拖放图片到此处、点击添加，或 Ctrl+V 粘贴
                        </span>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>

            <div className="px-3 py-2 border-t shrink-0 flex flex-col gap-2">
              {/* 根据模式显示不同的按钮 */}
              {(node.settings?.mode || 'video') === 'image' ? (
                <button
                  className={`w-full py-2 rounded text-xs font-medium transition-colors ${
                    theme === 'dark'
                      ? 'bg-blue-600 hover:bg-blue-500 text-white'
                      : 'bg-blue-500 hover:bg-blue-600 text-white'
                  }`}
                  onMouseDown={(e) => e.stopPropagation()}
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!node.settings?.prompt || node.settings.prompt.trim().length === 0) {
                      alert('请先输入描述');
                      return;
                    }

                    // 创建生成图片节点
                    const worldX = node.x + node.width + 100;
                    const worldY = node.y + node.height / 2;
                    const imageNodeId = `node-${crypto.randomUUID()}`;
                    const imageNode = buildGraphNode({
                      id: imageNodeId,
                      type: isCharacter ? 'generate-character-image' : 'generate-scene-image',
                      x: worldX - 200,
                      y: worldY - 200,
                      width: 400,
                      height: 450,
                      settings: {
                        model:
                          node.settings?.imageModel ||
                          apiConfigs.find((c) => c.type === 'Image')?.id ||
                          '',
                        prompt: node.settings?.filteredPrompt || node.settings?.prompt,
                        chatModel: node.settings?.chatModel, // 传递大模型选择
                        ratio: node.settings?.imageRatio || '16:9',
                        resolution: node.settings?.imageResolution || '2k',
                        referenceImages: node.settings?.referenceImages || [],
                        sourceType: node.type,
                        sourceId: node.id,
                      },
                    });
                    setNodes((prev) => [...prev, imageNode]);

                    // 创建连接
                    setConnections((prev) => [
                      ...prev,
                      buildGraphConnection({
                        id: `conn-${crypto.randomUUID()}`,
                        from: node.id,
                        to: imageNodeId,
                      }),
                    ]);
                  }}
                >
                  {isCharacter ? '生成角色图片' : '生成场景图片'}
                </button>
              ) : (
                <>
                  <button
                    className={`w-full py-2 rounded text-xs font-medium transition-colors ${
                      theme === 'dark'
                        ? 'bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 text-white'
                        : 'bg-green-600 hover:bg-green-500 text-white'
                    }`}
                    onMouseDown={(e) => e.stopPropagation()}
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (!node.settings?.prompt || node.settings.prompt.trim().length === 0) {
                        alert('请先输入描述');
                        return;
                      }

                      // 创建生成视频节点
                      const worldX = node.x + node.width + 100;
                      const worldY = node.y + node.height / 2;
                      const videoNodeId = `node-${crypto.randomUUID()}`;
                      const videoNode = buildGraphNode({
                        id: videoNodeId,
                        type: isCharacter ? 'generate-character-video' : 'generate-scene-video',
                        x: worldX - 200,
                        y: worldY - 200,
                        width: 400,
                        height: 450,
                        settings: {
                          model: 'sora-2',
                          duration: node.settings?.duration || '15s',
                          ratio: '16:9',
                          videoPrompt: node.settings?.filteredPrompt || node.settings?.prompt || '',
                          referenceImages: node.settings?.referenceImages || [],
                          sourceType: node.type,
                          sourceId: node.id,
                        },
                      });
                      setNodes((prev) => [...prev, videoNode]);

                      // 创建连接
                      setConnections((prev) => [
                        ...prev,
                        buildGraphConnection({
                          id: `conn-${crypto.randomUUID()}`,
                          from: node.id,
                          to: videoNodeId,
                        }),
                      ]);
                    }}
                  >
                    生成视频
                  </button>
                  {/* 视频模式下也显示生成图片按钮（仅场景描述） */}
                  {!isCharacter && (
                    <button
                      className={`w-full py-2 rounded text-xs font-medium transition-colors ${
                        theme === 'dark'
                          ? 'bg-blue-600 hover:bg-blue-500 text-white'
                          : 'bg-blue-500 hover:bg-blue-600 text-white'
                      }`}
                      onMouseDown={(e) => e.stopPropagation()}
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!node.settings?.prompt || node.settings.prompt.trim().length === 0) {
                          alert('请先输入描述');
                          return;
                        }

                        // 创建生成图片节点
                        const worldX = node.x + node.width + 100;
                        const worldY = node.y + node.height / 2;
                        const imageNodeId = `node-${crypto.randomUUID()}`;
                        const imageNode = buildGraphNode({
                          id: imageNodeId,
                          type: 'generate-scene-image',
                          x: worldX - 200,
                          y: worldY - 200,
                          width: 400,
                          height: 450,
                          settings: {
                            model:
                              node.settings?.imageModel ||
                              apiConfigs.find((c) => c.type === 'Image')?.id ||
                              '',
                            prompt: node.settings?.filteredPrompt || node.settings?.prompt,
                            chatModel: node.settings?.chatModel, // 传递大模型选择
                            ratio: node.settings?.imageRatio || '16:9',
                            resolution: node.settings?.imageResolution || '2k',
                            referenceImages: node.settings?.referenceImages || [],
                            sourceType: node.type,
                            sourceId: node.id,
                          },
                        });
                        setNodes((prev) => [...prev, imageNode]);

                        // 创建连接
                        setConnections((prev) => [
                          ...prev,
                          buildGraphConnection({
                            id: `conn-${crypto.randomUUID()}`,
                            from: node.id,
                            to: imageNodeId,
                          }),
                        ]);
                      }}
                    >
                      生成场景图片
                    </button>
                  )}
                </>
              )}
            </div>
          </>
        );
      })()}
    </div>
  );
};
