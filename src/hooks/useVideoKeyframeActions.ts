import { useCallback } from 'react';
import type { GraphNode } from '../domains/types/graphTypes';

type Updater<T> = T | ((prev: T) => T);

type UseVideoKeyframeActionsParams = {
  nodesMap: Map<string, GraphNode>;
  setNodes: (updater: Updater<GraphNode[]>) => void;
  extractKeyFrames: (
    videoUrl: string,
    options?: { fps?: number },
  ) => Promise<Array<{ time?: number; url?: string }>>;
};

export const useVideoKeyframeActions = ({
  nodesMap,
  setNodes,
  extractKeyFrames,
}: UseVideoKeyframeActionsParams) => {
  const detectScenesAndCapture = useCallback((videoUrl: string, threshold = 30) => {
    return new Promise<Array<{ time?: number; url?: string }>>((resolve, reject) => {
      const video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.src = videoUrl;
      video.muted = true;

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      const keyframes: Array<{ time: string; image: string }> = [];
      let prevData: Uint8ClampedArray | null = null;

      video.onloadeddata = async () => {
        canvas.width = 320;
        canvas.height = Math.floor(320 * (video.videoHeight / video.videoWidth));

        const duration = video.duration;
        const sampleRate = 2;

        video.currentTime = 0;

        const scan = async () => {
          const currentTime = video.currentTime;
          if (currentTime >= duration || Math.abs(currentTime - duration) < 0.01) {
            if (
              keyframes.length === 0 ||
              parseFloat(keyframes[keyframes.length - 1].time) < duration - 0.5
            ) {
              const hdCanvas = document.createElement('canvas');
              hdCanvas.width = video.videoWidth;
              hdCanvas.height = video.videoHeight;
              const hdCtx = hdCanvas.getContext('2d');
              video.currentTime = Math.max(0, duration - 0.1);
              await new Promise<void>((r) => {
                const timeout = setTimeout(() => r(), 200);
                video.onseeked = () => {
                  clearTimeout(timeout);
                  hdCtx.drawImage(video, 0, 0);
                  const lastTime = Math.max(0, duration - 0.1);
                  keyframes.push({
                    time: lastTime.toFixed(2),
                    image: hdCanvas.toDataURL('image/jpeg', 0.8),
                  });
                  r();
                };
              });
            }
            resolve(keyframes.map((kf) => ({ time: parseFloat(kf.time), url: kf.image })));
            return;
          }

          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const frameData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

          if (prevData) {
            let diff = 0;
            for (let i = 0; i < frameData.length; i += 4) {
              diff +=
                Math.abs(frameData[i] - prevData[i]) +
                Math.abs(frameData[i + 1] - prevData[i + 1]) +
                Math.abs(frameData[i + 2] - prevData[i + 2]);
            }
            const avgDiff = diff / ((frameData.length / 4) * 3);

            if (avgDiff > threshold) {
              const hdCanvas = document.createElement('canvas');
              hdCanvas.width = video.videoWidth;
              hdCanvas.height = video.videoHeight;
              hdCanvas.getContext('2d').drawImage(video, 0, 0);
              const dataUrl = hdCanvas.toDataURL('image/jpeg', 0.8);

              const captureTime = video.currentTime;
              keyframes.push({
                time: captureTime.toFixed(2),
                image: dataUrl,
              });
              prevData = null;
            } else {
              prevData = frameData;
            }
          } else {
            prevData = frameData;
            const current = video.currentTime;
            const hdCanvas = document.createElement('canvas');
            hdCanvas.width = video.videoWidth;
            hdCanvas.height = video.videoHeight;
            hdCanvas.getContext('2d').drawImage(video, 0, 0);
            keyframes.push({
              time: current.toFixed(2),
              image: hdCanvas.toDataURL('image/jpeg', 0.8),
            });
          }

          const nextTime = video.currentTime + 1 / sampleRate;
          if (nextTime >= duration) {
            if (
              keyframes.length === 0 ||
              parseFloat(keyframes[keyframes.length - 1].time) < duration - 0.5
            ) {
              const hdCanvas = document.createElement('canvas');
              hdCanvas.width = video.videoWidth;
              hdCanvas.height = video.videoHeight;
              const hdCtx = hdCanvas.getContext('2d');
              video.currentTime = Math.max(0, duration - 0.1);
              await new Promise<void>((r) => {
                const timeout = setTimeout(() => r(), 200);
                video.onseeked = () => {
                  clearTimeout(timeout);
                  hdCtx.drawImage(video, 0, 0);
                  const lastTime = Math.max(0, duration - 0.1);
                  keyframes.push({
                    time: lastTime.toFixed(2),
                    image: hdCanvas.toDataURL('image/jpeg', 0.8),
                  });
                  r();
                };
              });
            }
            resolve(keyframes.map((kf) => ({ time: parseFloat(kf.time), url: kf.image })));
            return;
          }
          video.currentTime = nextTime;
          await new Promise<void>((r) => {
            const timeout = setTimeout(() => r(), 200);
            video.onseeked = () => {
              clearTimeout(timeout);
              r();
            };
          });
          scan();
        };

        scan();
      };

      video.onerror = () => reject(new Error('视频加载失败，请检查格式或跨域设置'));
    });
  }, []);

  const handleAutoExtractKeyframes = useCallback(
    async (nodeId: string, fps = 2) => {
      const node = nodesMap.get(nodeId);
      if (!node?.content) return;
      setNodes((prev) => prev.map((n) => (n.id === nodeId ? { ...n, extractingFrames: true } : n)));
      try {
        const frames = await extractKeyFrames(node.content, { fps });
        const emptyKeyframes: Array<{ time?: number; url?: string }> = [];
        setNodes((prev) =>
          prev.map((n) =>
            n.id === nodeId
              ? { ...n, frames, selectedKeyframes: emptyKeyframes, extractingFrames: false }
              : n,
          ),
        );
      } catch (error) {
        console.error('视频抽帧失败', error);
        setNodes((prev) =>
          prev.map((n) => (n.id === nodeId ? { ...n, extractingFrames: false } : n)),
        );
      }
    },
    [extractKeyFrames, nodesMap, setNodes],
  );

  const handleSmartExtractKeyframes = useCallback(
    async (nodeId: string, threshold = 30) => {
      const node = nodesMap.get(nodeId);
      if (!node?.content) return;
      setNodes((prev) => prev.map((n) => (n.id === nodeId ? { ...n, extractingFrames: true } : n)));
      try {
        const frames = await detectScenesAndCapture(node.content, threshold);
        const emptyKeyframes: Array<{ time?: number; url?: string }> = [];
        setNodes((prev) =>
          prev.map((n) =>
            n.id === nodeId
              ? { ...n, frames, selectedKeyframes: emptyKeyframes, extractingFrames: false }
              : n,
          ),
        );
      } catch (error) {
        console.error('智能抽帧失败', error);
        const message = error instanceof Error ? error.message : String(error);
        alert(`智能抽帧失败: ${message}`);
        setNodes((prev) =>
          prev.map((n) => (n.id === nodeId ? { ...n, extractingFrames: false } : n)),
        );
      }
    },
    [detectScenesAndCapture, nodesMap, setNodes],
  );

  return {
    handleAutoExtractKeyframes,
    handleSmartExtractKeyframes,
  };
};
