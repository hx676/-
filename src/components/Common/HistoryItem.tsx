import type { ComponentType, MouseEvent, MouseEventHandler } from 'react';
import { memo } from 'react';
import { LazyBase64Image } from './LazyBase64Image';
import type { HistoryItem as HistoryItemType } from '../../domains/types/historyTypes';

type IconComponent = ComponentType<{ size?: number | string; className?: string }>;

type HistoryItemProps = {
  item: HistoryItemType;
  theme: string;
  lightboxItem?: HistoryItemType | null;
  onDelete?: (id: string) => void;
  onClick?: MouseEventHandler<HTMLDivElement>;
  onContextMenu?: MouseEventHandler<HTMLDivElement>;
  onImageClick?: (
    event: MouseEvent<HTMLDivElement>,
    item: HistoryItemType,
    imgUrl: string,
    idx: number,
  ) => void;
  onImageContextMenu?: (
    event: MouseEvent<HTMLDivElement>,
    item: HistoryItemType,
    imgUrl: string,
    idx: number,
  ) => void;
  onRefresh?: (item: HistoryItemType) => void;
  Loader2: IconComponent;
  Trash2: IconComponent;
  RefreshCw: IconComponent;
  performanceMode?: string;
  thumbnailUrl?: string | null;
};

export const HistoryItem = memo<HistoryItemProps>(
  ({
    item,
    theme,
    lightboxItem,
    onDelete,
    onClick,
    onContextMenu,
    onImageClick,
    onImageContextMenu,
    onRefresh,
    Loader2,
    Trash2,
    RefreshCw,
    performanceMode = 'off',
    thumbnailUrl = null,
  }) => {
    const getRemoteUrl = () => item.url || item.originalUrl || item.mjOriginalUrl || undefined;
    const getPreferredDragUrl = () => {
      const selectedIndex =
        item.selectedMjImageIndex !== undefined && item.selectedMjImageIndex !== null
          ? item.selectedMjImageIndex
          : null;

      if (selectedIndex !== null && selectedIndex >= 0) {
        return item.mjImages?.[selectedIndex] || getRemoteUrl() || undefined;
      }

      return getRemoteUrl() || item.mjImages?.[0] || undefined;
    };

    const getDisplayUrl = (originalUrl?: string | null) => {
      if (performanceMode !== 'off' && thumbnailUrl) return thumbnailUrl;
      return originalUrl || undefined;
    };

    return (
      <div
        className={`group rounded-lg overflow-hidden border relative cursor-pointer hover:border-blue-500/50 transition-colors ${
          theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-200'
        }`}
        style={{
          contentVisibility: 'auto',
          containIntrinsicSize: '1px 300px',
        }}
        onClick={onClick}
        onContextMenu={onContextMenu}
        draggable={item.status === 'completed'}
        onDragStart={(e) => {
          if (item.status !== 'completed') return;
          const url = getPreferredDragUrl() || '';
          if (!url) return;
          const contentType = item.type || 'image';
          e.dataTransfer.setData(
            'application/paicanvas-media',
            JSON.stringify({ url, type: contentType }),
          );
          e.dataTransfer.effectAllowed = 'copy';
        }}
      >
        {performanceMode !== 'off' && thumbnailUrl && (
          <div
            className={`absolute top-1 left-1 z-10 px-1 py-0.5 rounded text-[8px] bg-black/60 ${
              performanceMode === 'ultra' ? 'text-orange-400' : 'text-zinc-400'
            }`}
          >
            {performanceMode === 'ultra' ? '极速' : '缩略'}
          </div>
        )}

        <div
          className={`bg-black relative ${
            (item.mjImages && (item.mjImages.length === 4 || item.mjImages.length > 1)) ||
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
          }`}
        >
          {item.status === 'completed' ? (
            item.mjImages && (item.mjImages.length === 4 || item.mjImages.length > 1) ? (
              <div
                className={`w-full h-full grid gap-0.5 p-0.5 ${
                  item.mjImages.length === 4 ? 'grid-cols-2 grid-rows-2' : 'grid-cols-2'
                }`}
              >
                {item.mjImages.map((imgUrl, idx) => {
                  const displayImgUrl =
                    performanceMode !== 'off' && item.mjThumbnails && item.mjThumbnails[idx]
                      ? item.mjThumbnails[idx]
                      : imgUrl;
                  return (
                    <div
                      key={idx}
                      onClick={(e) => onImageClick && onImageClick(e, item, imgUrl, idx)}
                      onContextMenu={(e) =>
                        onImageContextMenu && onImageContextMenu(e, item, imgUrl, idx)
                      }
                      className={`relative w-full h-full cursor-pointer border-2 transition-all overflow-hidden ${
                        item.selectedMjImageIndex === idx &&
                        lightboxItem &&
                        lightboxItem.id === item.id
                          ? 'border-blue-500 scale-95'
                          : 'border-transparent hover:border-blue-500/50'
                      }`}
                    >
                      <LazyBase64Image
                        src={displayImgUrl}
                        loading="lazy"
                        className="w-full h-full object-contain"
                        alt={`生成图 ${idx + 1}`}
                        onError={(e) => {
                          if (imgUrl && e.currentTarget.src !== imgUrl) {
                            e.currentTarget.src = imgUrl;
                            return;
                          }
                          console.error(`图片 ${idx + 1} 加载失败`);
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                      {item.selectedMjImageIndex === idx &&
                        lightboxItem &&
                        lightboxItem.id === item.id && (
                          <div className="absolute top-1 right-1 w-3 h-3 bg-blue-500 rounded-full flex items-center justify-center z-10">
                            <svg
                              className="w-2 h-2 text-white"
                              fill="currentColor"
                              viewBox="0 0 20 20"
                            >
                              <path
                                fillRule="evenodd"
                                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </div>
                        )}
                    </div>
                  );
                })}
              </div>
            ) : item.type === 'image' ? (
              <LazyBase64Image
                src={getDisplayUrl(getRemoteUrl())}
                loading="lazy"
                className="w-full h-full object-cover"
                alt={item.prompt || '生成的图片'}
                onError={(e) => {
                  const remoteUrl = getRemoteUrl();
                  if (remoteUrl && e.currentTarget.src !== remoteUrl) {
                    e.currentTarget.src = remoteUrl;
                    return;
                  }
                  console.error('图片加载失败:', remoteUrl);
                  e.currentTarget.style.display = 'none';
                }}
              />
            ) : (
              <video
                src={getDisplayUrl(item.url || item.originalUrl)}
                className="w-full h-full object-cover"
                muted
                loop
                playsInline
                onError={(e) => {
                  const remoteUrl = item.url || item.originalUrl;
                  if (remoteUrl && e.currentTarget.currentSrc !== remoteUrl) {
                    e.currentTarget.src = remoteUrl;
                    e.currentTarget.load();
                    return;
                  }
                  console.error('视频加载失败:', remoteUrl);
                }}
              />
            )
          ) : item.status === 'failed' ? (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-red-400 px-2 text-center">
              <div className="text-[11px] font-semibold">生成失败</div>
              <div className="text-[9px] leading-snug line-clamp-3">
                {item.errorMsg || '未知错误'}
              </div>
            </div>
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Loader2 className="animate-spin text-zinc-600" />
            </div>
          )}

          <div className="absolute bottom-0 left-0 right-0 h-1 bg-zinc-800">
            <div
              className={`h-full transition-all ${
                item.status === 'failed' ? 'bg-red-500' : 'bg-blue-500'
              }`}
              style={{ width: `${item.progress}%` }}
            />
          </div>
        </div>

        <div className="p-2">
          <div className="flex justify-between items-start gap-2">
            <p
              className={`text-[10px] line-clamp-1 flex-1 ${
                theme === 'dark' ? 'text-zinc-400' : 'text-zinc-600'
              }`}
            >
              {item.prompt}
            </p>

            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete && onDelete(item.id);
              }}
              className={`shrink-0 p-0.5 mr-1 ${
                theme === 'dark'
                  ? 'text-zinc-500 hover:text-red-500'
                  : 'text-zinc-400 hover:text-red-500'
              }`}
              title="删除"
            >
              <Trash2 size={12} />
            </button>

            {item.type === 'video' &&
              (item.status === 'generating' || item.status === 'failed') && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onRefresh && onRefresh(item);
                  }}
                  className={`shrink-0 p-0.5 ${
                    theme === 'dark'
                      ? 'text-zinc-500 hover:text-white'
                      : 'text-zinc-400 hover:text-zinc-900'
                  }`}
                  title="刷新状态"
                >
                  <RefreshCw size={12} />
                </button>
              )}
          </div>

          <div
            className={`text-[9px] mt-1 ${theme === 'dark' ? 'text-zinc-500' : 'text-zinc-500'}`}
          >
            {item.modelName || item.modelId} · {item.time}
          </div>

          {item.status === 'failed' && (
            <div className="text-[9px] mt-1 text-red-400 line-clamp-2">
              {item.errorMsg || '生成失败'}
            </div>
          )}
        </div>
      </div>
    );
  },
);
