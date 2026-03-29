import { createBackendTask } from '../../../api/tasks';
import { uploadMidjourneyImages } from '../../utils/uploadUtils';

type MidjourneyNodeSettings = {
  mjMode?: string;
  mjVersion?: string;
  mjOref?: string;
  mjSref?: string;
  mjOw?: number;
};

type MidjourneyNode = {
  settings?: MidjourneyNodeSettings;
};

type MidjourneyParams = {
  prompt?: string;
  ratio?: string;
  nodeId?: string;
  node?: MidjourneyNode | null;
  connectedImages?: string[];
  baseUrl: string;
  apiKey: string;
  taskId: string;
  w: number;
  h: number;
  setHistory: (updater: (prev: any[]) => any[]) => void;
  pollMidjourneyJob: (...args: any[]) => void;
  getConnectedImageForInput: (nodeId?: string, inputType?: string) => string | null;
};

type MidjourneySubmitResponse = {
  code?: number;
  description?: string;
  result?: string;
};

export type SplitImageInfo = {
  url: string;
  width: number;
  height: number;
  ratio: number;
};

export const submitMidjourneyGeneration = async ({
  prompt,
  ratio,
  nodeId,
  node,
  connectedImages,
  baseUrl,
  apiKey,
  taskId,
  w,
  h,
  setHistory,
  pollMidjourneyJob,
  getConnectedImageForInput,
}: MidjourneyParams): Promise<void> => {
  const mjMode = node?.settings?.mjMode || 'fast';
  const mjVersion = node?.settings?.mjVersion || '--v 7';
  let mjPrompt = prompt || '';
  if (ratio && ratio !== 'Auto') {
    if (!mjPrompt.includes('--ar ')) {
      mjPrompt = `${mjPrompt} --ar ${ratio}`.trim();
    }
  }
  const orefConnected = getConnectedImageForInput(nodeId, 'oref');
  const srefConnected = getConnectedImageForInput(nodeId, 'sref');

  const imagesToUpload: string[] = [];
  const imageIndexMap = new Map<string, number>();
  let orefImageUrl = null;
  let srefImageUrl = null;
  let defaultImageUrls: Array<string | null> = [];

  const orefUrl = orefConnected || (node?.settings?.mjOref && node.settings.mjOref.trim());
  if (orefUrl && orefUrl.trim()) {
    let finalOrefUrl = orefUrl.trim();
    if (finalOrefUrl.startsWith('http')) {
      orefImageUrl = finalOrefUrl;
    } else if (finalOrefUrl.startsWith('data:')) {
      imagesToUpload.push(finalOrefUrl);
      imageIndexMap.set('oref', imagesToUpload.length - 1);
    } else {
      orefImageUrl = finalOrefUrl;
    }
  }
  const srefUrl = srefConnected || (node?.settings?.mjSref && node.settings.mjSref.trim());
  if (srefUrl && srefUrl.trim()) {
    let finalSrefUrl = srefUrl.trim();
    if (finalSrefUrl.startsWith('http')) {
      srefImageUrl = finalSrefUrl;
    } else if (finalSrefUrl.startsWith('data:')) {
      imagesToUpload.push(finalSrefUrl);
      imageIndexMap.set('sref', imagesToUpload.length - 1);
    } else {
      srefImageUrl = finalSrefUrl;
    }
  }
  if (connectedImages && connectedImages.length > 0) {
    for (const img of connectedImages) {
      const isOrefImage = orefConnected && img === orefConnected;
      const isSrefImage = srefConnected && img === srefConnected;
      if (!isOrefImage && !isSrefImage) {
        if (img.startsWith('http')) {
          defaultImageUrls.push(img);
        } else if (img.startsWith('data:')) {
          imagesToUpload.push(img);
          imageIndexMap.set(`default_${defaultImageUrls.length}`, imagesToUpload.length - 1);
          defaultImageUrls.push(null);
        } else {
          defaultImageUrls.push(img);
        }
      }
    }
  }
  if (imagesToUpload.length > 0) {
    try {
      const uploadedUrls = await uploadMidjourneyImages(imagesToUpload, baseUrl, apiKey);
      if (imageIndexMap.has('oref'))
        orefImageUrl = uploadedUrls[imageIndexMap.get('oref') as number];
      if (imageIndexMap.has('sref'))
        srefImageUrl = uploadedUrls[imageIndexMap.get('sref') as number];
      for (let i = 0; i < defaultImageUrls.length; i++) {
        if (defaultImageUrls[i] === null) {
          const key = `default_${i}`;
          if (imageIndexMap.has(key))
            defaultImageUrls[i] = uploadedUrls[imageIndexMap.get(key) as number];
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setHistory((prev) =>
        prev.map((hItem) =>
          hItem.id === taskId
            ? { ...hItem, status: 'failed', progress: 0, errorMsg: `图片上传失败: ${message}` }
            : hItem,
        ),
      );
      return;
    }
  }
  defaultImageUrls = defaultImageUrls.filter((url) => url !== null);
  let finalMjPrompt = '';
  if (defaultImageUrls.length > 0) finalMjPrompt = defaultImageUrls.join(' ') + ' ';
  finalMjPrompt += mjPrompt.trim();
  if (!finalMjPrompt.includes('--v ') && !finalMjPrompt.includes('--niji '))
    finalMjPrompt = `${finalMjPrompt} ${mjVersion}`.trim();
  if (ratio && ratio !== 'Auto' && !finalMjPrompt.includes('--ar '))
    finalMjPrompt = `${finalMjPrompt} --ar ${ratio}`.trim();
  if (orefImageUrl && !finalMjPrompt.includes('--oref '))
    finalMjPrompt = `${finalMjPrompt} --oref ${orefImageUrl}`.trim();
  if (node?.settings?.mjOw && node.settings.mjOw > 0 && !finalMjPrompt.includes('--ow '))
    finalMjPrompt =
      `${finalMjPrompt} --ow ${Math.min(1000, Math.max(1, node.settings.mjOw))}`.trim();
  if (srefImageUrl && !finalMjPrompt.includes('--sref '))
    finalMjPrompt = `${finalMjPrompt} --sref ${srefImageUrl}`.trim();

  const backendTask = await createBackendTask({
    type: 'image',
    modelId: 'mj-v7',
    prompt: finalMjPrompt,
    ratio,
    width: w,
    height: h,
    sourceNodeId: nodeId || null,
    sourceImages: defaultImageUrls.filter((url): url is string => typeof url === 'string'),
    options: {
      provider: 'midjourney',
      mode: mjMode,
      version: mjVersion,
      orefImageUrl,
      srefImageUrl,
      ow: node?.settings?.mjOw,
    },
  });
  const remoteTaskId = backendTask.remoteTaskId || backendTask.taskId;
  if (!remoteTaskId) throw new Error('未获取到任务ID');
  setHistory((prev) =>
    prev.map((hItem) =>
      hItem.id === taskId ? { ...hItem, remoteTaskId, status: 'generating', progress: 5 } : hItem,
    ),
  );
  pollMidjourneyJob(remoteTaskId, taskId, '', '', mjMode, w, h);
};

export const splitMidjourneyImage = async (
  imageUrl: string,
  ratio?: string,
): Promise<SplitImageInfo[]> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    const timeout = setTimeout(() => {
      reject(new Error('图片加载超时'));
    }, 30000);

    img.onload = () => {
      clearTimeout(timeout);
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;

        const singleWidth = Math.floor(img.width / 2);
        const singleHeight = Math.floor(img.height / 2);

        const actualRatio = singleWidth / singleHeight;

        const images: SplitImageInfo[] = [];

        for (let row = 0; row < 2; row++) {
          for (let col = 0; col < 2; col++) {
            const cropX = Math.max(0, Math.min(col * singleWidth, img.width - singleWidth));
            const cropY = Math.max(0, Math.min(row * singleHeight, img.height - singleHeight));
            const cropW = Math.min(singleWidth, img.width - cropX);
            const cropH = Math.min(singleHeight, img.height - cropY);

            canvas.width = cropW;
            canvas.height = cropH;

            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, cropW, cropH);

            ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

            const dataUrl = canvas.toDataURL('image/png');
            images.push({
              url: dataUrl,
              width: cropW,
              height: cropH,
              ratio: actualRatio,
            });
          }
        }

        console.log(
          `Midjourney: 切割图片完成，原图尺寸 ${img.width}x${img.height}，每张图尺寸 ${singleWidth}x${singleHeight}，比例 ${actualRatio.toFixed(2)}`,
        );
        resolve(images);
      } catch (error) {
        console.error('Midjourney: 切割图片时出错:', error);
        reject(error);
      }
    };

    img.onerror = (e) => {
      clearTimeout(timeout);
      console.error('Midjourney: Failed to load image for splitting:', e);
      reject(new Error('图片加载失败'));
    };

    img.src = imageUrl;
  });
};
