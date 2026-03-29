import { createBackendTask } from '../../../api/tasks';

type VeoConfig = { modelName?: string; [key: string]: unknown };
type VeoNode = { settings?: { veoFramesMode?: boolean } };

type VeoParams = {
  baseUrl: string;
  apiKey: string;
  config?: VeoConfig;
  prompt?: string;
  ratio?: string;
  connectedImages?: string[];
  sourceImage?: string;
  nodeId?: string;
  nodesMap: Map<string, VeoNode>;
  getConnectedImageForInput: (nodeId?: string, inputType?: string) => string | null;
  getImageDimensions: (src: string) => Promise<{ w: number; h: number }>;
  resizeImageForVeo: (imageUrl: string, maxWidth?: number, maxHeight?: number) => Promise<string>;
  getBase64FromUrl: (url: string) => Promise<string>;
  taskId: string;
  w: number;
  h: number;
  setHistory: (updater: (prev: any[]) => any[]) => void;
  pollVeoJob: (...args: any[]) => void;
};

export const submitVeoGeneration = async ({
  baseUrl,
  apiKey,
  config,
  prompt,
  ratio,
  connectedImages,
  sourceImage,
  nodeId,
  nodesMap,
  getConnectedImageForInput,
  getImageDimensions,
  resizeImageForVeo,
  getBase64FromUrl,
  taskId,
  w,
  h,
  setHistory,
  pollVeoJob,
}: VeoParams): Promise<void> => {
  void baseUrl;
  void apiKey;

  const currentNodeForVeo = nodeId ? nodesMap.get(nodeId) : undefined;
  const isVeo31FramesMode =
    config?.modelName === 'veo3.1' && !!currentNodeForVeo?.settings?.veoFramesMode;
  const veoStartFrame = isVeo31FramesMode ? getConnectedImageForInput(nodeId, 'veo_start') : null;
  const veoEndFrame = isVeo31FramesMode ? getConnectedImageForInput(nodeId, 'veo_end') : null;
  const veoFrameImages = [veoStartFrame, veoEndFrame].filter(Boolean);
  const effectiveConnectedImages = (
    veoFrameImages.length > 0 ? veoFrameImages : connectedImages
  ).slice(0, 2);
  const effectiveSourceImage = veoFrameImages.length > 0 ? veoFrameImages[0] : sourceImage;

  let images: Array<string | null> = [];
  if (effectiveConnectedImages && effectiveConnectedImages.length > 0) {
    images = await Promise.all(
      effectiveConnectedImages
        .filter((img) => img && typeof img === 'string' && img.trim().length > 0)
        .map(async (img) => {
          const trimmedImg = img.trim();

          if (trimmedImg.startsWith('http://') || trimmedImg.startsWith('https://')) {
            console.log('Veo: Processing HTTP URL for image');
            try {
              const dims = await getImageDimensions(trimmedImg);
              if (dims.w > 1920 || dims.h > 1920) {
                console.log(`Veo: 图片尺寸 ${dims.w}x${dims.h} 过大，需要缩放`);
                const resized = await resizeImageForVeo(trimmedImg, 1920, 1920);
                return resized;
              }
              return trimmedImg;
            } catch (e) {
              console.warn('Veo: 无法获取图片尺寸，尝试直接使用URL', e);
              return trimmedImg;
            }
          }

          console.log('Veo: Processing image (data/blob/other format)');
          try {
            const dims = await getImageDimensions(trimmedImg);
            if (dims.w > 1920 || dims.h > 1920) {
              console.log(`Veo: 图片尺寸 ${dims.w}x${dims.h} 过大，需要缩放`);
              const resized = await resizeImageForVeo(trimmedImg, 1920, 1920);
              return resized;
            }
            if (trimmedImg.startsWith('data:')) {
              return trimmedImg;
            }
            if (trimmedImg.startsWith('blob:')) {
              const base64 = await getBase64FromUrl(trimmedImg);
              return `data:image/png;base64,${base64}`;
            }
            if (
              trimmedImg.length > 100 &&
              !trimmedImg.includes('://') &&
              !trimmedImg.startsWith('data:')
            ) {
              return `data:image/png;base64,${trimmedImg}`;
            }
            const base64 = await getBase64FromUrl(trimmedImg);
            return `data:image/png;base64,${base64}`;
          } catch (e) {
            console.error('Veo: Failed to process image:', e);
            return null;
          }
        }),
    );
    images = images.filter(Boolean);
  } else if (effectiveSourceImage) {
    const trimmedSource = (effectiveSourceImage || '').trim();
    try {
      const dims = await getImageDimensions(trimmedSource);
      console.log(`Veo: 源图片尺寸 ${dims.w}x${dims.h}`);
      if (dims.w > 1920 || dims.h > 1920) {
        console.log(`Veo: 图片尺寸 ${dims.w}x${dims.h} 过大，缩放中...`);
        const resized = await resizeImageForVeo(trimmedSource, 1920, 1920);
        images = [resized];
      } else {
        if (trimmedSource.startsWith('http://') || trimmedSource.startsWith('https://')) {
          console.log('Veo: Using HTTP URL for source image (尺寸合适)');
          images = [trimmedSource];
        } else if (trimmedSource.startsWith('data:')) {
          console.log('Veo: Using data URL for source image (尺寸合适)');
          images = [trimmedSource];
        } else if (trimmedSource.startsWith('blob:')) {
          console.log('Veo: Converting blob URL to base64 for source image');
          const base64 = await getBase64FromUrl(trimmedSource);
          images = [`data:image/png;base64,${base64}`];
        } else {
          if (
            trimmedSource.length > 100 &&
            !trimmedSource.includes('://') &&
            !trimmedSource.startsWith('data:')
          ) {
            images = [`data:image/png;base64,${trimmedSource}`];
          } else {
            const base64 = await getBase64FromUrl(trimmedSource);
            images = [`data:image/png;base64,${base64}`];
          }
        }
      }
    } catch (e) {
      console.error('Veo: Failed to process source image:', e);
      throw new Error(`无法处理图片格式: ${e.message}`);
    }
  }

  if (images.length === 0 && (connectedImages?.length > 0 || sourceImage)) {
    console.error('Veo: 图片处理失败，images 数组为空', { connectedImages, sourceImage });
    throw new Error('图片处理失败：无法获取图片数据');
  }

  const validImages = images.filter((img, idx) => {
    if (!img || typeof img !== 'string') {
      console.warn(`Veo: 跳过无效图片（索引 ${idx}）: 不是字符串`);
      return false;
    }
    if (img === 'base64_data' || img.trim() === 'base64_data') {
      console.warn(`Veo: 跳过占位符图片（索引 ${idx}）: base64_data`);
      return false;
    }
    return true;
  });

  if (validImages.length === 0 && (connectedImages?.length > 0 || sourceImage)) {
    console.error('Veo: 所有图片数据都无效', { images, connectedImages, sourceImage });
    throw new Error('图片数据格式错误：所有图片数据都无效');
  }

  let aspectRatio: '16:9' | '9:16' | null = null;
  if (ratio && ratio !== 'Auto') {
    if (ratio === '16:9' || ratio === '9:16') {
      aspectRatio = ratio;
    } else {
      const aspectRatioValue = w / h;
      if (Math.abs(aspectRatioValue - 16 / 9) < Math.abs(aspectRatioValue - 9 / 16)) {
        aspectRatio = '16:9';
      } else {
        aspectRatio = '9:16';
      }
    }
  }

  const veoPayload = {
    model: config?.modelName || 'veo3.1',
    prompt,
    enhance_prompt: false,
    images: validImages.length > 0 ? validImages : [],
    ...(aspectRatio ? { aspect_ratio: aspectRatio } : {}),
  };

  console.log('Veo: 准备发送后端任务', {
    model: veoPayload.model,
    prompt: veoPayload.prompt?.substring(0, 50) + '...',
    imagesCount: veoPayload.images.length,
    firstImageType: veoPayload.images[0]
      ? veoPayload.images[0].startsWith('http')
        ? 'HTTP URL'
        : veoPayload.images[0].startsWith('data:')
          ? 'Data URL'
          : 'Unknown'
      : 'empty',
    firstImagePreview: veoPayload.images[0]
      ? veoPayload.images[0].startsWith('http')
        ? veoPayload.images[0].substring(0, 80)
        : veoPayload.images[0].substring(0, 100)
      : 'empty',
    aspect_ratio: veoPayload.aspect_ratio,
    payloadSize: JSON.stringify(veoPayload).length,
  });

  try {
    const backendTask = await createBackendTask({
      type: 'video',
      modelId: config?.modelName || 'veo3.1',
      prompt,
      ratio,
      width: w,
      height: h,
      sourceImage: effectiveSourceImage,
      sourceImages: validImages,
      sourceNodeId: nodeId || null,
      options: {
        provider: 'veo',
        aspectRatio,
        enhancePrompt: false,
      },
    });
    const jobId = backendTask.remoteTaskId || backendTask.taskId;

    if (!jobId) {
      console.error('Veo: 未找到 JobId', backendTask);
      throw new Error('Veo No JobId');
    }

    console.log('Veo: 成功获取 JobId', jobId);
    setHistory((prev) =>
      prev.map((h) => (h.id === taskId ? { ...h, status: 'generating', progress: 10 } : h)),
    );
    pollVeoJob(jobId, taskId, '', '', w, h);
    return;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Veo: 请求发送失败', error);
    setHistory((prev) =>
      prev.map((h) =>
        h.id === taskId ? { ...h, status: 'failed', errorMsg: message || '请求发送失败' } : h,
      ),
    );
    throw error;
  }
};
