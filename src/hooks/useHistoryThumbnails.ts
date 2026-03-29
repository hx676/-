import { useEffect } from 'react';
import { generateThumbnail } from '../services/cache';
import type { ThumbnailQuality } from '../services/cache/thumbnailService';
import type { HistoryItem } from '../domains/types/historyTypes';

type Updater<T> = T | ((prev: T) => T);

type UseHistoryThumbnailsParams = {
  historyPerformanceMode: string;
  history: HistoryItem[];
  setHistory: (updater: Updater<HistoryItem[]>) => void;
};

export const useHistoryThumbnails = ({
  historyPerformanceMode,
  history,
  setHistory,
}: UseHistoryThumbnailsParams) => {
  useEffect(() => {
    if (historyPerformanceMode === 'off') return;
    const MAX_THUMBNAIL_SOURCE_ITEMS = 60;

    const isCanvasCorsSafeUrl = (url?: string | null): boolean => {
      if (!url || typeof url !== 'string') return false;
      if (url.startsWith('data:') || url.startsWith('blob:')) return true;
      if (url.startsWith('http://127.0.0.1:') || url.startsWith('http://localhost:')) return true;
      try {
        if (typeof window !== 'undefined' && url.startsWith(window.location.origin)) return true;
      } catch {
        /* ignore */
      }
      return false;
    };

    const generateThumbnailsForHistory = async () => {
      const quality: ThumbnailQuality = historyPerformanceMode === 'ultra' ? 'ultra' : 'normal';
      const itemsNeedThumbnail = history
        .slice(0, MAX_THUMBNAIL_SOURCE_ITEMS)
        .filter(
          (item) =>
            item.status === 'completed' &&
            item.type === 'image' &&
            (item.url || item.originalUrl) &&
            !item.thumbnailUrl,
        );

      const batchSize = 2;
      for (let i = 0; i < Math.min(itemsNeedThumbnail.length, batchSize); i++) {
        const item = itemsNeedThumbnail[i];
        try {
          const thumbnailSource = item.url || item.originalUrl;
          if (!isCanvasCorsSafeUrl(thumbnailSource)) continue;
          const thumbnail = await generateThumbnail(thumbnailSource, quality);

          let mjThumbnails = null;
          if (item.mjImages && item.mjImages.length > 0) {
            mjThumbnails = await Promise.all(
              item.mjImages.map((url) => {
                const src = url;
                if (!isCanvasCorsSafeUrl(src)) return Promise.resolve(null);
                return generateThumbnail(src, quality);
              }),
            );
          }

          if (thumbnail || mjThumbnails) {
            setHistory((prev) =>
              prev.map((h) =>
                h.id === item.id
                  ? {
                      ...h,
                      thumbnailUrl: thumbnail || h.thumbnailUrl,
                      mjThumbnails: mjThumbnails || h.mjThumbnails,
                    }
                  : h,
              ),
            );
          }
        } catch (e) {
          console.warn('[缩略图] 生成失败:', e);
        }
      }
    };

    const timer = setTimeout(generateThumbnailsForHistory, 400);
    return () => clearTimeout(timer);
  }, [historyPerformanceMode, history, setHistory]);
};
