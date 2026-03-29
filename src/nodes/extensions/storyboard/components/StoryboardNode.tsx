import {
  FolderOpen,
  ImagePlus,
  LayoutGrid,
  Link as LinkIcon,
  Loader2,
  Play,
  Plus,
  Trash2,
  Users,
  Video,
  X,
} from 'lucide-react';
import type { ChangeEvent, ClipboardEvent, DragEvent } from 'react';
import type { GraphNode, GraphNodeByType } from '../../../../domains/types/graphTypes';
import type { ApiConfig } from '../../../../stores/apiConfigStore';
import type { CharacterLibraryItem } from '../../../../stores/characterStore';
import type { ActiveShotState } from '../../../../stores/uiStateStore';
import type { StoryboardShot } from '../../../../domains/types/storyboardTypes';

type Updater<T> = T | ((prev: T) => T);
type NodeAction = (...args: unknown[]) => void;

type StoryboardNodeProps = {
  node: GraphNodeByType<'storyboard-node'>;
  theme: string;
  apiConfigs: ApiConfig[];
  activeShot: ActiveShotState;
  setActiveShot: (updater: Updater<ActiveShotState>) => void;
  setIsMouseOverStoryboard: (value: boolean) => void;
  getConnectedVideoAnalyzeNode: (nodeId: string) => GraphNode | null;
  importShotsFromAnalysis: NodeAction;
  getDefaultDurationForModel: NodeAction;
  getDefaultDurationsForModel: NodeAction;
  updateShot: NodeAction;
  generateSingleShot: NodeAction;
  deleteShot: NodeAction;
  addEmptyShot: NodeAction;
  characterLibrary: CharacterLibraryItem[];
  characterReferenceBarExpanded: Record<string, boolean>;
  setCharacterReferenceBarExpanded: (updater: Updater<Record<string, boolean>>) => void;
  setCharactersOpen: (value: boolean) => void;
};

export const StoryboardNode = ({
  node,
  theme,
  apiConfigs,
  activeShot,
  setActiveShot,
  setIsMouseOverStoryboard,
  getConnectedVideoAnalyzeNode,
  importShotsFromAnalysis,
  getDefaultDurationForModel,
  getDefaultDurationsForModel,
  updateShot,
  generateSingleShot,
  deleteShot,
  addEmptyShot,
  characterLibrary,
  characterReferenceBarExpanded,
  setCharacterReferenceBarExpanded,
  setCharactersOpen,
}: StoryboardNodeProps) => {
  const getDurationForModel = getDefaultDurationForModel as (modelId: string) => string;
  const getDurationsForModel = getDefaultDurationsForModel as (modelId: string) => string[];
  const shots = (node.settings?.shots as StoryboardShot[] | undefined) || [];
  // --- 辅助函数：处理单个镜头的图片上传 ---
  const handleShotImageUpload = (e: ChangeEvent<HTMLInputElement>, shotId: string) => {
    const file = e.currentTarget.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => updateShot(node.id, shotId, { image_url: ev.target?.result });
      reader.readAsDataURL(file);
    }
  };

  // --- 辅助函数：处理单个镜头的粘贴 (Ctrl+V) ---
  const handleShotPaste = (e: ClipboardEvent<HTMLDivElement>, shotId: string) => {
    const items = e.clipboardData.items;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        e.preventDefault();
        e.stopPropagation();
        const blob = items[i].getAsFile();
        const reader = new FileReader();
        reader.onload = (ev) => updateShot(node.id, shotId, { image_url: ev.target?.result });
        reader.readAsDataURL(blob);
        return;
      }
    }
  };

  // --- 辅助函数：处理单个镜头的拖拽 (Drop) ---
  const handleShotDrop = (e: DragEvent<HTMLDivElement>, shotId: string) => {
    e.preventDefault();
    e.stopPropagation();

    // 1. 尝试从浏览器外部拖入文件
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (ev) => updateShot(node.id, shotId, { image_url: ev.target?.result });
        reader.readAsDataURL(file);
        return;
      }
    }

    // 2. 尝试从左侧历史记录拖入 (需要配合你在 Sidebar 设置的 dataTransfer)
    // 这里假设历史记录拖拽时没有传递复杂数据，通常较难直接拦截 React 组件间的拖拽
    // 建议使用上面的"本地上传"或"粘贴"作为主要交互
  };

  return (
    <div
      className={`flex flex-col h-full rounded-xl overflow-hidden pointer-events-auto transition-colors ${
        theme === 'dark'
          ? 'bg-zinc-950 border border-zinc-800'
          : 'bg-white border border-zinc-300 shadow-sm'
      }`}
      onMouseEnter={() => setIsMouseOverStoryboard(true)}
      onMouseLeave={() => setIsMouseOverStoryboard(false)}
    >
      {/* Header */}
      <div
        className={`px-4 py-3 border-b flex justify-between items-center shrink-0 ${
          theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
        }`}
      >
        <div className="flex items-center gap-2">
          <LayoutGrid size={16} className="text-purple-500" />
          <span
            className={`font-bold text-xs ${theme === 'dark' ? 'text-zinc-200' : 'text-zinc-800'}`}
          >
            {node.settings?.projectTitle || '智能分镜表'}
          </span>
        </div>
        {getConnectedVideoAnalyzeNode(node.id) && (
          <button
            onClick={() => importShotsFromAnalysis(node.id)}
            className="text-xs bg-blue-600 px-2 py-1 rounded text-white hover:bg-blue-500 transition-colors shadow-sm"
            onMouseDown={(e) => e.stopPropagation()}
          >
            同步分析结果
          </button>
        )}
      </div>

      {/* List */}
      <div
        className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-3 min-h-0 bg-opacity-50"
        onWheel={(e) => {
          e.stopPropagation();
        }}
      >
        {shots.length > 0 ? (
          shots.map((shot, idx) => {
            const isActiveShot = activeShot?.nodeId === node.id && activeShot?.shotId === shot.id;
            return (
              <div
                key={shot.id}
                tabIndex={0} // 允许聚焦以响应键盘事件
                onClick={(e) => {
                  e.stopPropagation(); // 防止触发节点选择
                  setActiveShot({ nodeId: node.id, shotId: shot.id });
                  e.currentTarget.focus(); // 关键：点击行即聚焦，激活粘贴
                }}
                onPaste={(e) => handleShotPaste(e, shot.id)} // 关键：在行级别监听粘贴
                className={`flex gap-3 p-3 rounded-lg border transition-all group/shot cursor-pointer outline-none focus:ring-2 focus:ring-blue-500/50 ${
                  isActiveShot
                    ? 'border-blue-500 ring-1 ring-blue-500 bg-blue-500/5 z-10'
                    : theme === 'dark'
                      ? 'bg-zinc-900/50 border-zinc-800 hover:border-zinc-600'
                      : 'bg-white border-zinc-200 hover:border-blue-300 hover:shadow-md'
                }`}
              >
                {/* Index */}
                <div
                  className={`font-mono text-sm w-6 shrink-0 flex items-start pt-1 font-bold ${
                    theme === 'dark' ? 'text-zinc-600' : 'text-zinc-400'
                  }`}
                >
                  {idx + 1}
                </div>

                {/* Video/Image Preview with Interaction */}
                <div
                  className={`w-32 aspect-video rounded border relative group overflow-hidden shrink-0 transition-colors ${
                    theme === 'dark' ? 'bg-black border-zinc-800' : 'bg-zinc-100 border-zinc-300'
                  }`}
                  onClick={(e) => {
                    e.stopPropagation(); // 防止触发行选择
                  }}
                  onDrop={(e) => handleShotDrop(e, shot.id)}
                  onDragOver={(e) => e.preventDefault()}
                >
                  {/* 视频预览（优先显示） */}
                  {shot.video_url ? (
                    <>
                      <video
                        src={shot.video_url}
                        className="w-full h-full object-cover rounded"
                        controls
                        onMouseDown={(e) => e.stopPropagation()}
                      />
                      {/* 清除/重新生成按钮 */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          updateShot(node.id, shot.id, { video_url: '', status: 'draft' });
                        }}
                        className={`absolute top-1 right-1 p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity ${
                          theme === 'dark'
                            ? 'bg-black/60 hover:bg-red-600 text-white'
                            : 'bg-white/80 hover:bg-red-500 text-white'
                        }`}
                        title="清除视频"
                      >
                        <X size={10} />
                      </button>
                    </>
                  ) : shot.status === 'generating' ? (
                    /* 生成中状态 */
                    <div
                      className={`w-full h-full flex flex-col items-center justify-center text-[10px] gap-2 ${
                        theme === 'dark' ? 'bg-zinc-900 text-zinc-300' : 'bg-zinc-100 text-zinc-600'
                      }`}
                    >
                      <Loader2 size={20} className="animate-spin text-blue-500" />
                      <span>视频生成中...</span>
                    </div>
                  ) : shot.image_url ? (
                    /* 图片预览（作为参考图） */
                    <>
                      <img
                        src={shot.image_url}
                        className="w-full h-full object-cover"
                        alt={`镜头 ${idx + 1}`}
                      />
                      {/* 删除按钮 UI */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          updateShot(node.id, shot.id, { image_url: '' });
                        }}
                        className={`absolute top-1 right-1 p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity ${
                          theme === 'dark'
                            ? 'bg-black/60 hover:bg-red-600 text-white'
                            : 'bg-white/80 hover:bg-red-500 text-white'
                        }`}
                        title="移除图片"
                      >
                        <X size={10} />
                      </button>
                    </>
                  ) : (
                    /* 默认状态：显示占位符 */
                    <div
                      className={`w-full h-full flex flex-col items-center justify-center text-[10px] gap-1 ${
                        theme === 'dark' ? 'text-zinc-700' : 'text-zinc-400'
                      }`}
                    >
                      <ImagePlus size={14} />
                      <span>点击粘贴/拖入</span>
                    </div>
                  )}

                  {/* Hover Overlay for Upload（仅在无视频和图片时显示） */}
                  {!shot.video_url && !shot.image_url && (
                    <label className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs transition-opacity cursor-pointer">
                      <span className="flex flex-col items-center gap-1">
                        <FolderOpen size={14} />
                        选择图片
                      </span>
                      <input
                        type="file"
                        className="hidden"
                        accept="image/*"
                        onChange={(e) => handleShotImageUpload(e, shot.id)}
                      />
                    </label>
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0 flex flex-col gap-2">
                  {/* Control Bar: Model, Ratio, Duration */}
                  <div className="flex gap-2 items-center flex-wrap">
                    {/* Video Model Select */}
                    <select
                      value={
                        shot.model ||
                        apiConfigs.find((c) => c.type === 'Video' && c.id === 'sora-2')?.id ||
                        apiConfigs.find((c) => c.type === 'Video')?.id ||
                        ''
                      }
                      onChange={(e) => {
                        const newModel = e.currentTarget.value;
                        const config = apiConfigs.find((c) => c.id === newModel);
                        const defaultDuration = getDurationForModel(newModel);
                        updateShot(node.id, shot.id, {
                          model: newModel,
                          duration: shot.duration || defaultDuration,
                        });
                      }}
                      onClick={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.stopPropagation()}
                      className={`text-xs px-2 py-1 rounded border outline-none transition-colors ${
                        theme === 'dark'
                          ? 'bg-zinc-800 border-zinc-700 text-zinc-200 hover:border-zinc-600'
                          : 'bg-white border-zinc-300 text-zinc-800 hover:border-zinc-400'
                      }`}
                    >
                      {apiConfigs
                        .filter((c) => c.type === 'Video')
                        .map((config) => (
                          <option key={config.id} value={config.id}>
                            {config.provider || config.modelName || config.id}
                          </option>
                        ))}
                    </select>

                    {/* Ratio Select */}
                    <select
                      value={shot.ratio || '16:9'}
                      onChange={(e) =>
                        updateShot(node.id, shot.id, { ratio: e.currentTarget.value })
                      }
                      onClick={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.stopPropagation()}
                      className={`text-xs px-2 py-1 rounded border outline-none transition-colors ${
                        theme === 'dark'
                          ? 'bg-zinc-800 border-zinc-700 text-zinc-200 hover:border-zinc-600'
                          : 'bg-white border-zinc-300 text-zinc-800 hover:border-zinc-400'
                      }`}
                    >
                      {['16:9', '9:16', '1:1', '4:3', '3:4'].map((ratio) => (
                        <option key={ratio} value={ratio}>
                          {ratio}
                        </option>
                      ))}
                    </select>

                    {/* Duration Select */}
                    {(() => {
                      const currentModel =
                        shot.model ||
                        apiConfigs.find((c) => c.type === 'Video' && c.id === 'sora-2')?.id ||
                        apiConfigs.find((c) => c.type === 'Video')?.id ||
                        '';
                      const config = apiConfigs.find((c) => c.id === currentModel);
                      const availableDurations =
                        config?.durations || getDurationsForModel(currentModel);
                      const defaultDuration = getDurationForModel(currentModel);
                      return (
                        <select
                          value={shot.duration || defaultDuration}
                          onChange={(e) =>
                            updateShot(node.id, shot.id, { duration: e.currentTarget.value })
                          }
                          onClick={(e) => e.stopPropagation()}
                          onMouseDown={(e) => e.stopPropagation()}
                          className={`text-xs px-2 py-1 rounded border outline-none transition-colors ${
                            theme === 'dark'
                              ? 'bg-zinc-800 border-zinc-700 text-zinc-200 hover:border-zinc-600'
                              : 'bg-white border-zinc-300 text-zinc-800 hover:border-zinc-400'
                          }`}
                        >
                          {availableDurations.map((duration) => (
                            <option key={duration} value={duration}>
                              {duration}
                            </option>
                          ))}
                        </select>
                      );
                    })()}
                  </div>

                  <textarea
                    className={`text-sm outline-none resize-none bg-transparent transition-all ${
                      theme === 'dark'
                        ? 'text-zinc-200 placeholder:text-zinc-700'
                        : 'text-zinc-800 placeholder:text-zinc-400'
                    }`}
                    value={shot.description || ''}
                    placeholder="画面描述..."
                    onChange={(e) =>
                      updateShot(node.id, shot.id, { description: e.currentTarget.value })
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      // 确保点击文本框时也激活卡片
                      if (!isActiveShot) {
                        setActiveShot({ nodeId: node.id, shotId: shot.id });
                      }
                    }}
                    onMouseDown={(e) => e.stopPropagation()}
                    onFocus={(e) => {
                      e.stopPropagation();
                      // 确保聚焦时激活卡片
                      if (!isActiveShot) {
                        setActiveShot({ nodeId: node.id, shotId: shot.id });
                      }
                    }}
                    onInput={(e) => {
                      // 输入时自动调整高度（仅在激活状态下）
                      if (isActiveShot) {
                        e.currentTarget.style.height = 'auto';
                        e.currentTarget.style.height = e.currentTarget.scrollHeight + 'px';
                      }
                    }}
                    ref={(el) => {
                      // 当卡片激活时，自动调整高度以显示所有内容
                      if (el && isActiveShot) {
                        el.style.height = 'auto';
                        el.style.height = el.scrollHeight + 'px';
                      }
                    }}
                    style={{
                      minHeight: isActiveShot ? '8rem' : '2.5rem',
                      height: isActiveShot ? 'auto' : '2.5rem',
                      transition: 'all 0.2s ease-in-out',
                    }}
                  />
                  <div
                    className={`p-2 rounded text-xs font-mono border transition-all relative ${
                      theme === 'dark'
                        ? 'bg-zinc-950 border-zinc-800 text-zinc-400'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                    }`}
                    style={{
                      minHeight: isActiveShot ? '8rem' : '2rem',
                      transition: 'all 0.2s ease-in-out',
                    }}
                  >
                    <textarea
                      className="w-full bg-transparent outline-none resize-none placeholder:text-opacity-50 transition-all pr-8"
                      value={shot.prompt || ''}
                      placeholder="等待生成提示词..."
                      onChange={(e) =>
                        updateShot(node.id, shot.id, { prompt: e.currentTarget.value })
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        // 确保点击文本框时也激活卡片
                        if (!isActiveShot) {
                          setActiveShot({ nodeId: node.id, shotId: shot.id });
                        }
                      }}
                      onMouseDown={(e) => e.stopPropagation()}
                      onFocus={(e) => {
                        e.stopPropagation();
                        // 确保聚焦时激活卡片
                        if (!isActiveShot) {
                          setActiveShot({ nodeId: node.id, shotId: shot.id });
                        }
                      }}
                      onInput={(e) => {
                        // 输入时自动调整高度（仅在激活状态下）
                        if (isActiveShot) {
                          e.currentTarget.style.height = 'auto';
                          e.currentTarget.style.height = e.currentTarget.scrollHeight + 'px';
                        }
                      }}
                      ref={(el) => {
                        // 当卡片激活时，自动调整高度以显示所有内容
                        if (el && isActiveShot) {
                          el.style.height = 'auto';
                          el.style.height = el.scrollHeight + 'px';
                        }
                      }}
                      style={{
                        minHeight: isActiveShot ? '8rem' : '2rem',
                        height: isActiveShot ? 'auto' : '2rem',
                        transition: 'all 0.2s ease-in-out',
                      }}
                    />
                    {(shot.model === 'sora-2' || shot.model === 'sora-2-pro') &&
                      characterLibrary.length > 0 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setCharactersOpen(true);
                          }}
                          className={`absolute top-2 right-2 p-1 rounded transition-colors ${
                            theme === 'dark'
                              ? 'text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800'
                              : 'text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200'
                          }`}
                          title="插入角色"
                        >
                          <Users size={12} />
                        </button>
                      )}
                  </div>

                  {/* 角色引用栏 (仅 Sora 模型) */}
                  {(() => {
                    const currentModel = shot.model || '';
                    const isSora =
                      currentModel &&
                      (currentModel.includes('sora') ||
                        currentModel === 'sora-2' ||
                        currentModel === 'sora-2-pro');

                    if (!isSora || characterLibrary.length === 0) return null;

                    const currentPrompt = shot.prompt || '';
                    const expandKey = `${node.id}-${shot.id}`;
                    const isExpanded = characterReferenceBarExpanded[expandKey] || false;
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
                            {(isExpanded
                              ? characterLibrary
                              : characterLibrary.slice(0, maxVisible)
                            ).map((char) => {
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
                                    updateShot(node.id, shot.id, { prompt: newPrompt });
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
                            })}
                          </div>
                          {shouldShowExpand && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (isExpanded) {
                                  // 收起：关闭展开状态
                                  setCharacterReferenceBarExpanded((prev) => {
                                    const updated = { ...prev };
                                    delete updated[expandKey];
                                    return updated;
                                  });
                                } else {
                                  // 展开：打开角色库侧边栏
                                  setCharactersOpen(true);
                                  setCharacterReferenceBarExpanded((prev) => ({
                                    ...prev,
                                    [expandKey]: true,
                                  }));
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

                  <div className="flex gap-1 flex-wrap items-center mt-1">
                    {shot.tags?.map((tag, tagIdx) => (
                      <span
                        key={tagIdx}
                        className={`px-1.5 py-0.5 text-[10px] rounded border ${
                          theme === 'dark'
                            ? 'bg-blue-900/30 text-blue-300 border-blue-800'
                            : 'bg-blue-50 text-blue-600 border-blue-200'
                        }`}
                      >
                        {tag}
                      </span>
                    ))}
                    {shot.camera && (
                      <span
                        className={`px-1.5 py-0.5 text-[10px] rounded border flex items-center gap-1 ${
                          theme === 'dark'
                            ? 'bg-purple-900/30 text-purple-300 border-purple-800'
                            : 'bg-purple-50 text-purple-600 border-purple-200'
                        }`}
                      >
                        <Video size={8} /> {shot.camera}
                      </span>
                    )}
                    {shot.time_range && (
                      <span
                        className={`text-[10px] ml-auto font-mono ${
                          theme === 'dark' ? 'text-zinc-600' : 'text-zinc-400'
                        }`}
                      >
                        {shot.time_range}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div
                  className={`flex flex-col gap-2 justify-center border-l pl-2 shrink-0 ${
                    theme === 'dark' ? 'border-zinc-800' : 'border-zinc-200'
                  }`}
                >
                  <button
                    onClick={() => generateSingleShot(node.id, shot)}
                    className={`p-1.5 rounded text-white shadow-sm transition-all active:scale-95 ${
                      shot.status === 'generating'
                        ? 'bg-zinc-500 cursor-not-allowed'
                        : 'bg-green-600 hover:bg-green-500'
                    }`}
                    title="生成此镜头"
                    onMouseDown={(e) => e.stopPropagation()}
                    disabled={shot.status === 'generating'}
                  >
                    {shot.status === 'generating' ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Play size={14} fill="currentColor" />
                    )}
                  </button>
                  <button
                    onClick={() => deleteShot(node.id, shot.id)}
                    className={`p-1.5 transition-colors ${
                      theme === 'dark'
                        ? 'text-zinc-600 hover:text-red-500'
                        : 'text-zinc-400 hover:text-red-600'
                    }`}
                    title="删除镜头"
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <div
            className={`flex flex-col items-center justify-center h-40 gap-3 rounded-lg border-2 border-dashed ${
              theme === 'dark' ? 'border-zinc-800 text-zinc-600' : 'border-zinc-300 text-zinc-400'
            }`}
          >
            <LayoutGrid size={32} className="opacity-50" />
            <span className="text-xs">暂无分镜，请添加或同步分析结果</span>
          </div>
        )}
      </div>

      {/* Footer */}
      <div
        className={`p-3 border-t shrink-0 ${
          theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
        }`}
      >
        <button
          onClick={() => addEmptyShot(node.id)}
          className={`w-full py-2 border border-dashed text-xs rounded transition-colors flex items-center justify-center gap-2 ${
            theme === 'dark'
              ? 'border-zinc-700 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
              : 'border-zinc-300 text-zinc-500 hover:bg-white hover:text-blue-600 hover:border-blue-400'
          }`}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <Plus size={14} /> 添加空白镜头
        </button>
      </div>
    </div>
  );
};
