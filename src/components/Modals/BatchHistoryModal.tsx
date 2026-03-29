import type { HistoryItem as HistoryItemType } from '../../domains/types/historyTypes';
import {
  ArrowRightSquare,
  Check,
  FileImage,
  HardDrive,
  Loader2,
  Maximize2,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '../ui/button';

type Updater<T> = T | ((prev: T) => T);

type BatchHistoryModalProps = {
  batchModalOpen: boolean;
  theme: string;
  setBatchModalOpen: (updater: Updater<boolean>) => void;
  setBatchSelectedIds: (updater: Updater<Set<string>>) => void;
  batchSelectedIds: Set<string>;
  history: HistoryItemType[];
  setHistory: (updater: Updater<HistoryItemType[]>) => void;
  setLightboxItem: (updater: Updater<HistoryItemType | null>) => void;
  screenToWorld: (x: number, y: number) => { x: number; y: number };
  isVideoUrl: (url?: string) => boolean;
  getImageDimensions: (url: string) => Promise<{ w: number; h: number }>;
  addNode: (...args: unknown[]) => void;
};

export function BatchHistoryModal({
  batchModalOpen,
  theme,
  setBatchModalOpen,
  setBatchSelectedIds,
  batchSelectedIds,
  history,
  setHistory,
  setLightboxItem,
  screenToWorld,
  isVideoUrl,
  getImageDimensions,
  addNode,
}: BatchHistoryModalProps) {
  if (!batchModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={() => {
          setBatchModalOpen(false);
          setBatchSelectedIds(new Set());
        }}
      />
      <div
        className={`relative w-[90vw] h-[85vh] max-w-7xl rounded-lg shadow-2xl flex flex-col ${
          theme === 'dark'
            ? 'bg-[#121214] border border-zinc-800'
            : 'bg-white border border-zinc-200'
        }`}
      >
        {/* 顶部栏 */}
        <div
          className={`p-4 border-b flex items-center justify-between ${
            theme === 'dark' ? 'border-zinc-800' : 'border-zinc-200'
          }`}
        >
          <div className="flex items-center gap-4">
            <h2
              className={`text-lg font-bold ${
                theme === 'dark' ? 'text-zinc-100' : 'text-zinc-900'
              }`}
            >
              批量素材管理
            </h2>
            <span className={`text-sm ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-600'}`}>
              已选中 {batchSelectedIds.size} 项
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (batchSelectedIds.size === history.length) {
                  setBatchSelectedIds(new Set());
                } else {
                  setBatchSelectedIds(new Set(history.map((item) => item.id)));
                }
              }}
              className={`px-3 py-1.5 text-xs rounded transition-colors ${
                theme === 'dark'
                  ? 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
              }`}
            >
              {batchSelectedIds.size === history.length ? '取消全选' : '全选'}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                if (batchSelectedIds.size === 0) return;
                const selectedItems = history.filter((item) => batchSelectedIds.has(item.id));
                const confirmMsg = `确定要删除选中的 ${batchSelectedIds.size} 项吗？`;

                if (confirm(confirmMsg)) {
                  setHistory((prev) => {
                    const filtered = prev.filter((item) => !batchSelectedIds.has(item.id));
                    return filtered;
                  });
                  setBatchSelectedIds(new Set());
                }
              }}
              disabled={batchSelectedIds.size === 0}
              className={`px-3 py-1.5 text-xs rounded transition-colors flex items-center gap-1.5 ${
                batchSelectedIds.size === 0
                  ? theme === 'dark'
                    ? 'bg-zinc-800/50 text-zinc-600 cursor-not-allowed'
                    : 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
                  : 'bg-red-600 text-white hover:bg-red-700'
              }`}
            >
              <Trash2 size={14} />
              批量删除
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                if (batchSelectedIds.size === 0) return;
                const selectedItems = history.filter((item) => batchSelectedIds.has(item.id));
                const itemsWithRemoteCache = selectedItems.filter((item) => item.url);
                const hasRemoteCache = itemsWithRemoteCache.length > 0;

                if (!hasRemoteCache) {
                  alert('选中的项目中没有可清理的缓存');
                  return;
                }

                const itemsToClear = itemsWithRemoteCache;
                const confirmMsg = `将清理 ${itemsToClear.length} 项后端缓存的URL引用（不删除历史记录）。\n\n确定继续？`;

                if (confirm(confirmMsg)) {
                  setHistory((prev) => {
                    const updated = prev.map((item) => {
                      if (!batchSelectedIds.has(item.id)) return item;

                      if (item.url) {
                        return { ...item, originalUrl: item.url, url: null, mjImages: null };
                      }
                      return item;
                    });
                    return updated;
                  });
                  setBatchSelectedIds(new Set());
                  alert(`已清理 ${itemsToClear.length} 项后端缓存`);
                }
              }}
              disabled={batchSelectedIds.size === 0}
              className={`px-3 py-1.5 text-xs rounded transition-colors flex items-center gap-1.5 ${
                batchSelectedIds.size === 0
                  ? theme === 'dark'
                    ? 'bg-zinc-800/50 text-zinc-600 cursor-not-allowed'
                    : 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
                  : 'bg-orange-600 text-white hover:bg-orange-700'
              }`}
            >
              <HardDrive size={14} />
              清理缓存
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                if (batchSelectedIds.size === 0) return;
                const selectedItems = history.filter(
                  (item) => batchSelectedIds.has(item.id) && (item.url || item.originalUrl),
                );
                if (selectedItems.length === 0) {
                  alert('选中的项目中没有有效的素材');
                  return;
                }

                // 获取画布中心坐标
                const world = screenToWorld(window.innerWidth / 2, window.innerHeight / 2);

                // 计算起始位置（稍微偏移，避免重叠）
                const startX = world.x;
                const startY = world.y;

                // 批量添加到画布
                selectedItems.forEach((item, index) => {
                  const offsetX = (index % 5) * 20; // 每行5个，横向偏移
                  const offsetY = Math.floor(index / 5) * 20; // 纵向偏移

                  let content = item.url || item.originalUrl;
                  if (item.type === 'video' && !isVideoUrl(content)) {
                    content += (content.includes('?') ? '&' : '?') + 'force_video_display=true';
                  }

                  // 根据类型添加节点
                  if (item.type === 'image') {
                    // 尝试获取图片尺寸
                    (async () => {
                      try {
                        const dims = await getImageDimensions(content);
                        addNode(
                          'input-image',
                          startX + offsetX,
                          startY + offsetY,
                          null,
                          content,
                          dims,
                        );
                      } catch (e) {
                        addNode('input-image', startX + offsetX, startY + offsetY, null, content);
                      }
                    })();
                  } else if (item.type === 'video') {
                    addNode('video-input', startX + offsetX, startY + offsetY, null, content);
                  }
                });

                setBatchModalOpen(false);
                setBatchSelectedIds(new Set());
              }}
              disabled={batchSelectedIds.size === 0}
              className={`px-3 py-1.5 text-xs rounded transition-colors flex items-center gap-1.5 ${
                batchSelectedIds.size === 0
                  ? theme === 'dark'
                    ? 'bg-zinc-800/50 text-zinc-600 cursor-not-allowed'
                    : 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              <ArrowRightSquare size={14} />
              发送到画布
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setBatchModalOpen(false);
                setBatchSelectedIds(new Set());
              }}
              className={`p-1.5 rounded transition-colors ${
                theme === 'dark'
                  ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                  : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200'
              }`}
            >
              <X size={18} />
            </Button>
          </div>
        </div>

        {/* 内容区 - 网格布局 */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4">
          <div className="grid grid-cols-4 gap-4">
            {history.map((item) => {
              const isSelected = batchSelectedIds.has(item.id);
              const hasFourImages = item.mjImages && item.mjImages.length === 4;
              const getLocalUrl = (url?: string | null) => {
                if (!url) return url;
                return url;
              };
              const displayUrl = hasFourImages
                ? null // 四宫格不使用单一URL
                : item.mjImages && item.mjImages.length > 1
                  ? getLocalUrl(item.mjImages[item.selectedMjImageIndex || 0] || item.mjImages[0])
                  : item.url || item.originalUrl;

              return (
                <div
                  key={item.id}
                  onClick={() => {
                    const newSet = new Set(batchSelectedIds);
                    if (isSelected) {
                      newSet.delete(item.id);
                    } else {
                      newSet.add(item.id);
                    }
                    setBatchSelectedIds(newSet);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    // 准备要显示的item，确保包含正确的url和selectedMjImageIndex
                    const displayItem = {
                      ...item,
                      url: hasFourImages
                        ? getLocalUrl(item.mjImages[item.selectedMjImageIndex || 0])
                        : displayUrl,
                      selectedMjImageIndex:
                        item.mjImages && item.mjImages.length > 1
                          ? item.selectedMjImageIndex || 0
                          : undefined,
                    };
                    setLightboxItem(displayItem);
                  }}
                  className={`relative rounded-lg overflow-hidden border-2 cursor-pointer transition-all ${
                    isSelected
                      ? 'border-blue-500 shadow-lg shadow-blue-500/20'
                      : theme === 'dark'
                        ? 'border-zinc-800 hover:border-zinc-700'
                        : 'border-zinc-200 hover:border-zinc-300'
                  }`}
                >
                  {/* 缓存标识 - 左上角 */}
                  {item.status === 'completed' && (
                    <div className="absolute top-2 left-2 z-10 flex flex-col gap-1">
                      {item.url && (
                        <span className="px-1.5 py-0.5 text-[10px] rounded bg-orange-500/90 text-white backdrop-blur-sm">
                          后端缓存
                        </span>
                      )}
                    </div>
                  )}

                  {/* 选中标记和查看按钮 */}
                  <div className="absolute top-2 right-2 z-10 flex items-center gap-1.5">
                    {isSelected && (
                      <div className="bg-blue-500 rounded-full p-1">
                        <Check size={16} className="text-white" />
                      </div>
                    )}
                    {item.status === 'completed' && (displayUrl || hasFourImages) && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          // 准备要显示的item，确保包含正确的url和selectedMjImageIndex
                          const displayItem = {
                            ...item,
                            url: hasFourImages
                              ? getLocalUrl(item.mjImages[item.selectedMjImageIndex || 0])
                              : displayUrl,
                            selectedMjImageIndex:
                              item.mjImages && item.mjImages.length > 1
                                ? item.selectedMjImageIndex || 0
                                : undefined,
                          };
                          setLightboxItem(displayItem);
                        }}
                        className={`p-1.5 rounded-full transition-colors backdrop-blur-sm ${
                          theme === 'dark'
                            ? 'bg-black/60 text-white hover:bg-black/80'
                            : 'bg-white/80 text-zinc-700 hover:bg-white'
                        }`}
                        title="查看大图 (双击也可查看)"
                      >
                        <Maximize2 size={14} />
                      </Button>
                    )}
                  </div>

                  {/* 缩略图 - 四宫格或单图 */}
                  <div
                    className={`relative ${
                      hasFourImages
                        ? 'aspect-square'
                        : (item.mjImages && item.mjImages.length > 1) ||
                            (item.mjNeedsSplit && item.apiConfig?.modelId?.includes('mj'))
                          ? (() => {
                              const ratio = item.mjRatio || '1:1';
                              if (ratio === '16:9') return 'aspect-video';
                              if (ratio === '9:16') return 'aspect-[9/16]';
                              if (ratio === '4:3') return 'aspect-[4/3]';
                              if (ratio === '3:4') return 'aspect-[3/4]';
                              if (ratio === '21:9') return 'aspect-[21/9]';
                              return 'aspect-square';
                            })()
                          : 'aspect-video'
                    } ${theme === 'dark' ? 'bg-zinc-900' : 'bg-zinc-100'}`}
                  >
                    {item.status === 'completed' ? (
                      hasFourImages ? (
                        // 四宫格显示
                        <div className="w-full h-full grid grid-cols-2 grid-rows-2 gap-0.5">
                          {item.mjImages.map((imgUrl, idx) => {
                            const localImgUrl = getLocalUrl(imgUrl);
                            return (
                              <div
                                key={idx}
                                className={`relative overflow-hidden cursor-pointer transition-all ${
                                  item.selectedMjImageIndex === idx
                                    ? 'ring-2 ring-blue-500 ring-inset'
                                    : 'hover:brightness-110'
                                }`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  // 更新选中的图片索引
                                  setHistory((prev) =>
                                    prev.map((h) =>
                                      h.id === item.id
                                        ? { ...h, selectedMjImageIndex: idx, url: imgUrl }
                                        : h,
                                    ),
                                  );
                                }}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  setLightboxItem({
                                    ...item,
                                    url: localImgUrl,
                                    selectedMjImageIndex: idx,
                                  });
                                }}
                              >
                                <img
                                  src={localImgUrl}
                                  className="w-full h-full object-cover"
                                  alt={`生成图 ${idx + 1}`}
                                  onError={(e) => {
                                    // 本地失败时回退到原始URL
                                    if (e.currentTarget.src !== imgUrl) {
                                      e.currentTarget.src = imgUrl;
                                    } else {
                                      e.currentTarget.style.display = 'none';
                                    }
                                  }}
                                />
                                {/* 图片序号 */}
                                <div
                                  className={`absolute bottom-0.5 left-0.5 text-[9px] px-1 rounded ${
                                    theme === 'dark'
                                      ? 'bg-black/60 text-white'
                                      : 'bg-white/80 text-zinc-700'
                                  }`}
                                >
                                  {idx + 1}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : displayUrl ? (
                        item.type === 'video' || isVideoUrl(displayUrl) ? (
                          <video
                            src={displayUrl}
                            className="w-full h-full object-contain"
                            muted
                            playsInline
                          />
                        ) : (
                          <img
                            src={displayUrl}
                            className="w-full h-full object-contain"
                            alt="生成图"
                            onError={(e) => {
                              // 本地失败时回退到原始URL
                              const originalUrl =
                                item.mjImages && item.mjImages.length > 1
                                  ? item.mjImages[item.selectedMjImageIndex || 0] ||
                                    item.mjImages[0]
                                  : item.url;
                              if (e.currentTarget.src !== originalUrl && originalUrl) {
                                e.currentTarget.src = originalUrl;
                              } else {
                                e.currentTarget.style.display = 'none';
                              }
                            }}
                          />
                        )
                      ) : (
                        <div
                          className={`w-full h-full flex items-center justify-center ${
                            theme === 'dark' ? 'text-zinc-600' : 'text-zinc-400'
                          }`}
                        >
                          <FileImage size={24} />
                        </div>
                      )
                    ) : (
                      <div
                        className={`w-full h-full flex items-center justify-center ${
                          theme === 'dark' ? 'text-zinc-600' : 'text-zinc-400'
                        }`}
                      >
                        {item.status === 'generating' ? (
                          <Loader2 size={24} className="animate-spin" />
                        ) : (
                          <FileImage size={24} />
                        )}
                      </div>
                    )}
                  </div>

                  {/* 底部信息 */}
                  <div
                    className={`p-2 text-xs ${
                      theme === 'dark' ? 'bg-zinc-900 text-zinc-300' : 'bg-zinc-50 text-zinc-700'
                    }`}
                  >
                    <div className="truncate font-medium">{item.prompt || '未命名'}</div>
                    <div className="text-[10px] opacity-70 mt-0.5">
                      {item.modelName || '未知模型'} • {item.time}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
