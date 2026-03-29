type JimengConfig = { modelName?: string; [key: string]: unknown };

type JimengParams = {
  baseUrl: string;
  config?: JimengConfig;
  modelId: string;
  prompt?: string;
  ratio: string;
  resolution: string;
  connectedImages?: string[];
  sourceImage?: string;
  getImageDimensions: (src: string) => Promise<{ w: number; h: number }>;
  getBlobFromUrl: (url: string) => Promise<Blob>;
  blobToDataURL: (blob: Blob) => Promise<string>;
};

export const buildJimengRequest = async ({
  baseUrl,
  config,
  modelId,
  prompt,
  ratio,
  resolution,
  connectedImages,
  sourceImage,
  getImageDimensions,
  getBlobFromUrl,
  blobToDataURL,
}: JimengParams): Promise<{
  endpoint: string;
  payload: Record<string, unknown>;
  useMultipart: boolean;
}> => {
  const getJimengModelName = () => {
    if (modelId.includes('jimeng-4.5')) return 'jimeng-4.5';
    if (modelId.includes('jimeng-4.1')) return 'jimeng-4.1';
    if (modelId.includes('jimeng-3.1')) return 'jimeng-3.1';
    if (
      config?.modelName &&
      (config.modelName.includes('jimeng-4.5') ||
        config.modelName.includes('jimeng-4.1') ||
        config.modelName.includes('jimeng-3.1'))
    ) {
      return config.modelName;
    }
    return 'jimeng-4.5';
  };

  if (Array.isArray(connectedImages) && connectedImages.length > 0) {
    const endpoint = `${baseUrl.replace(/\/v1\/?$/, '')}/v1/images/compositions`;
    if (!prompt || prompt.trim() === '') throw new Error('图生图功能需要提供提示词');

    let jimengRatio = ratio;
    let jimengResolution = '2k';

    if (ratio === 'Auto' && sourceImage) {
      try {
        const sourceDims = await getImageDimensions(sourceImage);
        const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
        const divisor = gcd(sourceDims.w, sourceDims.h);
        jimengRatio = `${sourceDims.w / divisor}:${sourceDims.h / divisor}`;

        if (resolution === 'Auto') {
          const maxSide = Math.max(sourceDims.w, sourceDims.h);
          jimengResolution = maxSide <= 1024 ? '1k' : maxSide <= 2048 ? '2k' : '4k';
        }
      } catch (e) {
        jimengRatio = '1:1';
      }
    } else {
      jimengRatio = ratio === 'Auto' ? '1:1' : ratio;
    }

    if (resolution !== 'Auto') {
      jimengResolution = resolution === '1K' ? '1k' : resolution === '2K' ? '2k' : '4k';
    }

    const imagePromises = connectedImages.map(async (imgUrl) => {
      const safeUrl = (imgUrl || '').trim();
      if (!safeUrl) return safeUrl;
      if (safeUrl.startsWith('data:')) return safeUrl;
      if (
        safeUrl.startsWith('blob:') ||
        safeUrl.startsWith('http://') ||
        safeUrl.startsWith('https://')
      ) {
        const blob = await getBlobFromUrl(safeUrl);
        return await blobToDataURL(blob);
      }
      return safeUrl;
    });
    const base64Images = await Promise.all(imagePromises);
    const jimengModelName = getJimengModelName();

    const payload = {
      model: jimengModelName,
      prompt: prompt.trim(),
      images: base64Images,
      ratio: jimengRatio,
      resolution: jimengResolution,
      response_format: 'url',
    };

    return { endpoint, payload, useMultipart: false };
  }

  const endpoint = `${baseUrl.replace(/\/v1\/?$/, '')}/v1/images/generations`;
  const jimengRatio = ratio === 'Auto' ? '1:1' : ratio;
  let jimengResolution = '2k';
  if (resolution === '1K') jimengResolution = '1k';
  else if (resolution === '2K') jimengResolution = '2k';
  else if (resolution === '4K') jimengResolution = '4k';

  if (!prompt || prompt.trim() === '') throw new Error('提示词不能为空');

  const jimengModelName = getJimengModelName();
  const payload = {
    model: jimengModelName,
    prompt: prompt.trim(),
    ratio: jimengRatio,
    resolution: jimengResolution,
    response_format: 'url',
  };

  return { endpoint, payload, useMultipart: false };
};
