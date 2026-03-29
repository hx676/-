import type { ChangeEvent, DragEvent } from 'react';
import { useCallback } from 'react';
import type { GraphNode } from '../domains/types/graphTypes';

type Updater<T> = T | ((prev: T) => T);

type UseMediaInputActionsParams = {
  setNodes: (updater: Updater<GraphNode[]>) => void;
  getImageDimensions: (url: string) => Promise<{ w: number; h: number }>;
  getVideoMetadata: (url: string) => Promise<{ duration: number; w: number; h: number }>;
};

export const useMediaInputActions = ({
  setNodes,
  getImageDimensions,
  getVideoMetadata,
}: UseMediaInputActionsParams) => {
  const handleDrop = useCallback(
    (nodeId: string, e: DragEvent<HTMLElement>) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.classList.remove('drag-over');
      const files = Array.from(e.dataTransfer.files);
      const imageFiles = files.filter((file) => file.type.startsWith('image/'));
      if (imageFiles.length > 0) {
        const file = imageFiles[0];
        const reader = new FileReader();
        reader.onload = async (ev) => {
          const result = ev.target?.result;
          if (typeof result !== 'string') return;
          const content = result;
          let dimensions = { w: 0, h: 0 };
          try {
            dimensions = await getImageDimensions(content);
          } catch (error) {
            console.warn('读取图片尺寸失败', error);
          }
          setNodes((prev) =>
            prev.map((n) => (n.id === nodeId ? { ...n, content: content, dimensions } : n)),
          );
        };
        reader.readAsDataURL(file);
      }
    },
    [getImageDimensions, setNodes],
  );

  const handleDragOver = useCallback((e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.classList.add('drag-over');
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.classList.remove('drag-over');
  }, []);

  const handleFileUpload = useCallback(
    (nodeId: string, e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = async (ev) => {
          const result = ev.target?.result;
          if (typeof result !== 'string') return;
          const content = result;
          let dimensions = { w: 0, h: 0 };
          try {
            dimensions = await getImageDimensions(content);
          } catch (error) {
            console.warn('读取图片尺寸失败', error);
          }
          setNodes((prev) =>
            prev.map((n) => (n.id === nodeId ? { ...n, content: content, dimensions } : n)),
          );
        };
        reader.readAsDataURL(file);
      }
    },
    [getImageDimensions, setNodes],
  );

  const handleVideoFileUpload = useCallback(
    (nodeId: string, file?: File | null) => {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const result = ev.target?.result;
        if (typeof result !== 'string') return;
        const content = result;
        let videoMeta = { duration: 0, w: 0, h: 0 };
        try {
          videoMeta = await getVideoMetadata(content);
        } catch (e) {
          console.warn('读取视频元信息失败', e);
        }
        setNodes((prev) =>
          prev.map((n) =>
            n.id === nodeId
              ? {
                  ...n,
                  content,
                  videoMeta,
                  frames: [] as Array<{ time?: number; url?: string; type?: string }>,
                  selectedKeyframes: [] as Array<{ time?: number; url?: string }>,
                  extractingFrames: false,
                  videoFileName: file.name,
                }
              : n,
          ),
        );
      };
      reader.readAsDataURL(file);
    },
    [getVideoMetadata, setNodes],
  );

  const handleVideoDrop = useCallback(
    (nodeId: string, e: DragEvent<HTMLElement>) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.classList.remove('drag-over');
      const files = Array.from(e.dataTransfer.files);
      const videoFile = files.find((file) => file.type.startsWith('video/'));
      if (videoFile) {
        handleVideoFileUpload(nodeId, videoFile);
      }
    },
    [handleVideoFileUpload],
  );

  return {
    handleDrop,
    handleDragOver,
    handleDragLeave,
    handleFileUpload,
    handleVideoFileUpload,
    handleVideoDrop,
  };
};
