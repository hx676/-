import { createBackendTask } from '../../../api/tasks';

type GrokConfig = { modelName?: string; [key: string]: unknown };

type GrokParams = {
  baseUrl: string;
  apiKey: string;
  config?: GrokConfig;
  modelId: string;
  prompt?: string;
  ratio?: string;
  resolution?: string;
  duration: string;
  sourceImage?: string;
  getBlobFromUrl: (url: string) => Promise<Blob>;
  setHistory: (updater: (prev: any[]) => any[]) => void;
  pollSoraJob: (...args: any[]) => void;
  taskId: string;
  w: number;
  h: number;
};

export const submitGrokGeneration = async ({
  baseUrl,
  apiKey,
  config,
  modelId,
  prompt,
  ratio,
  resolution,
  duration,
  sourceImage,
  getBlobFromUrl,
  setHistory,
  pollSoraJob,
  taskId,
  w,
  h,
}: GrokParams): Promise<void> => {
  void baseUrl;
  void apiKey;
  const durationInt = parseInt(duration, 10);
  const aspectRatioStr = ratio && ratio !== 'Auto' ? ratio : '3:2';
  const resolutionStr = resolution && resolution !== 'Auto' ? resolution : '1080P';

  console.log(
    `[Grok] Starting generation (JSON Mode). Duration: ${durationInt || 'N/A'} (type: ${typeof durationInt}), ratio: ${aspectRatioStr}, resolution: ${resolutionStr}`,
  );

  const payload: Record<string, any> = {
    model: config?.modelName || 'grok-video-3',
    prompt: prompt,
    ratio: aspectRatioStr,
    resolution: resolutionStr,
  };
  if (Number.isFinite(durationInt) && durationInt > 0) {
    payload.duration = durationInt;
  }

  if (sourceImage) {
    try {
      console.log('[Grok] Converting image to Base64...');
      let base64Data = '';

      if (sourceImage.startsWith('data:')) {
        base64Data = sourceImage;
      } else {
        const blob = await getBlobFromUrl(sourceImage);
        base64Data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      }

      payload.images = [base64Data];
    } catch (e) {
      console.error('Grok Image Conversion Failed:', e);
      alert('图片处理失败，请检查图片链接或跨域设置');
      return;
    }
  }

  const backendTask = await createBackendTask({
    type: 'video',
    modelId,
    prompt,
    ratio: aspectRatioStr,
    resolution: resolutionStr,
    duration: durationInt,
    width: w,
    height: h,
    sourceImage,
    sourceNodeId: null,
    options: {
      provider: 'grok',
      images: payload.images,
    },
  });

  const jobId = backendTask.remoteTaskId || backendTask.taskId;
  if (!jobId) {
    console.error('Grok No Task ID:', backendTask);
    throw new Error('API 未返回 Task ID');
  }

  setHistory((prev) =>
    prev.map((h) =>
      h.id === taskId ? { ...h, status: 'generating', progress: 10, remoteTaskId: jobId } : h,
    ),
  );
  pollSoraJob(jobId, taskId, '', '', w, h, modelId);
};
