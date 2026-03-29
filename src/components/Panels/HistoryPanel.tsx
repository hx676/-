import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { HistoryItem } from '../Common/HistoryItem';
import type { HistoryItem as HistoryItemType } from '../../domains/types/historyTypes';
import type { IconsMap } from '../../constants/icons';
import { Button } from '../ui/button';

type Updater<T> = T | ((prev: T) => T);

type HistoryPanelProps = {
  historyOpen: boolean;
  theme: string;
  historyPerformanceMode: string;
  setHistoryPerformanceMode: (updater: Updater<string>) => void;
  setHistory: (updater: Updater<HistoryItemType[]>) => void;
  history: HistoryItemType[];
  lightboxItem: HistoryItemType | null;
  setLightboxItem: (updater: Updater<HistoryItemType | null>) => void;
  deleteHistoryItem: (id: string) => void;
  handleHistoryRightClick: (
    event: MouseEvent<HTMLDivElement>,
    item: HistoryItemType,
    imgUrl?: string,
    idx?: number,
  ) => void;
  pollVeoJob: (...args: unknown[]) => void;
  pollSoraJob: (...args: unknown[]) => void;
  setBatchModalOpen: (updater: Updater<boolean>) => void;
  setBatchSelectedIds: (updater: Updater<Set<string>>) => void;
  setHistoryOpen: (updater: Updater<boolean>) => void;
  icons: IconsMap;
};

export function HistoryPanel({
  historyOpen,
  theme,
  historyPerformanceMode,
  setHistoryPerformanceMode,
  setHistory,
  history,
  lightboxItem,
  setLightboxItem,
  deleteHistoryItem,
  handleHistoryRightClick,
  pollVeoJob,
  pollSoraJob,
  setBatchModalOpen,
  setBatchSelectedIds,
  setHistoryOpen,
  icons,
}: HistoryPanelProps) {
  if (!historyOpen) return null;

  const pageSize =
    historyPerformanceMode === 'ultra' ? 20 : historyPerformanceMode === 'normal' ? 40 : 80;
  const [visibleCount, setVisibleCount] = useState(pageSize);

  useEffect(() => {
    setVisibleCount(pageSize);
  }, [historyOpen, historyPerformanceMode, pageSize]);

  useEffect(() => {
    setVisibleCount((prev) =>
      Math.min(Math.max(prev, pageSize), Math.max(history.length, pageSize)),
    );
  }, [history.length, pageSize]);

  const visibleHistory = useMemo(() => history.slice(0, visibleCount), [history, visibleCount]);
  const hasMoreHistory = visibleCount < history.length;
  const resolveHistoryPreviewUrl = (item: HistoryItemType, imageIndex?: number | null) => {
    const selectedIndex =
      imageIndex !== undefined && imageIndex !== null
        ? imageIndex
        : item.selectedMjImageIndex !== undefined
          ? item.selectedMjImageIndex
          : null;

    if (selectedIndex !== null && selectedIndex >= 0) {
      return (
        item.mjImages?.[selectedIndex] || item.url || item.originalUrl || item.mjOriginalUrl || ''
      );
    }

    return item.url || item.originalUrl || item.mjOriginalUrl || item.mjImages?.[0] || '';
  };

  return (
    <div
      className={`w-72 z-30 flex flex-col animate-in slide-in-from-left border-r transition-colors duration-300 ${theme === 'dark' ? 'bg-[#121214] border-zinc-800' : 'bg-zinc-50 border-zinc-200'}`}
    >
      <div
        className={`p-3 border-b flex justify-between items-center ${theme === 'dark' ? 'border-zinc-800' : 'border-zinc-200'}`}
      >
        <h3 className={`font-bold text-xs ${theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'}`}>
          生成历史
        </h3>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              const modes = ['off', 'normal', 'ultra'];
              const currentIdx = modes.indexOf(historyPerformanceMode);
              const nextIdx = (currentIdx + 1) % modes.length;
              setHistoryPerformanceMode(modes[nextIdx]);
            }}
            className={`p-1.5 rounded transition-colors flex items-center gap-1 ${
              historyPerformanceMode === 'ultra'
                ? theme === 'dark'
                  ? 'text-orange-400 bg-orange-500/20 hover:bg-orange-500/30'
                  : 'text-orange-600 bg-orange-100 hover:bg-orange-200'
                : historyPerformanceMode === 'normal'
                  ? theme === 'dark'
                    ? 'text-green-400 bg-green-500/20 hover:bg-green-500/30'
                    : 'text-green-600 bg-green-100 hover:bg-green-200'
                  : theme === 'dark'
                    ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                    : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200'
            }`}
            title={
              historyPerformanceMode === 'ultra'
                ? '极致性能模式（点击关闭）'
                : historyPerformanceMode === 'normal'
                  ? '普通性能模式（点击切换极致）'
                  : '性能模式已关闭（点击开启）'
            }
          >
            <icons.Zap size={14} />
            {historyPerformanceMode === 'ultra' && (
              <span className="text-[9px] font-bold">MAX</span>
            )}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setBatchModalOpen(true);
              setBatchSelectedIds(new Set());
            }}
            className={`p-1.5 rounded transition-colors ${
              theme === 'dark'
                ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200'
            }`}
            title="批量管理"
          >
            <icons.LayoutGrid size={14} />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0"
            onClick={() => setHistoryOpen(false)}
          >
            <icons.X size={12} className={theme === 'dark' ? 'text-zinc-500' : 'text-zinc-400'} />
          </Button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-3">
        <div className={`text-[10px] ${theme === 'dark' ? 'text-zinc-500' : 'text-zinc-500'}`}>
          {`当前显示 ${visibleHistory.length} / ${history.length} 条历史记录`}
        </div>

        {visibleHistory.map((item) => (
          <HistoryItem
            key={item.id}
            item={item}
            theme={theme}
            lightboxItem={lightboxItem}
            onDelete={deleteHistoryItem}
            onClick={() => {
              const displayUrl = resolveHistoryPreviewUrl(item);
              if (displayUrl) {
                const currentIndex =
                  item.mjImages && item.mjImages.length > 1
                    ? item.selectedMjImageIndex !== undefined
                      ? item.selectedMjImageIndex
                      : 0
                    : 0;
                setLightboxItem({
                  ...item,
                  url: resolveHistoryPreviewUrl(item, currentIndex),
                  selectedMjImageIndex: currentIndex,
                });
              }
            }}
            onContextMenu={(e) => handleHistoryRightClick(e, item)}
            onImageClick={(e, currentItem, imgUrl, idx) => {
              e.stopPropagation();
              setHistory((prev: HistoryItemType[]) =>
                prev.map((hItem) =>
                  hItem.id === currentItem.id
                    ? { ...hItem, url: imgUrl, selectedMjImageIndex: idx }
                    : hItem,
                ),
              );
              const updatedItem = {
                ...currentItem,
                url: resolveHistoryPreviewUrl(currentItem, idx),
                selectedMjImageIndex: idx,
              };
              setLightboxItem(updatedItem);
            }}
            onImageContextMenu={(e, currentItem, imgUrl, idx) =>
              handleHistoryRightClick(e, currentItem, imgUrl, idx)
            }
            onRefresh={(currentItem) => {
              if (currentItem.apiConfig) {
                setHistory((prev: HistoryItemType[]) =>
                  prev.map((h) =>
                    h.id === currentItem.id
                      ? { ...h, status: 'generating', errorMsg: null, progress: 5 }
                      : h,
                  ),
                );
                if (currentItem.modelName.includes('veo'))
                  pollVeoJob(
                    currentItem.remoteTaskId,
                    currentItem.id,
                    currentItem.apiConfig.baseUrl,
                    currentItem.apiConfig.apiKey,
                    currentItem.width,
                    currentItem.height,
                  );
                else
                  pollSoraJob(
                    currentItem.remoteTaskId,
                    currentItem.id,
                    currentItem.apiConfig.baseUrl,
                    currentItem.apiConfig.apiKey,
                    currentItem.width,
                    currentItem.height,
                    currentItem.apiConfig.modelId || '',
                  );
              }
            }}
            Loader2={icons.Loader2}
            Trash2={icons.Trash2}
            RefreshCw={icons.RefreshCw}
            performanceMode={historyPerformanceMode}
            thumbnailUrl={item.thumbnailUrl}
          />
        ))}

        {hasMoreHistory ? (
          <Button
            variant="ghost"
            size="md"
            onClick={() => setVisibleCount((prev) => Math.min(prev + pageSize, history.length))}
            className={`w-full py-2 text-xs ${
              theme === 'dark'
                ? 'border border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                : 'border border-zinc-300 text-zinc-700 hover:bg-zinc-100'
            }`}
          >
            {`加载更多 (${Math.min(pageSize, history.length - visibleCount)} 条)`}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
