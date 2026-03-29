import { buildNanoBananaRequest } from './providers/nanoBanana';
import { buildGptImageRequest } from './providers/gptImage';
import { buildFluxKontextRequest } from './providers/fluxKontext';
import { submitMidjourneyGeneration } from './providers/midjourney';
import { buildJimengRequest } from './providers/jimeng';

type ApiConfigLike = {
  modelName?: string;
  provider?: string;
  [key: string]: unknown;
};

type ImageGenerationParams = {
  baseUrl: string;
  apiKey: string;
  modelId: string;
  config?: ApiConfigLike;
  prompt?: string;
  ratio: string;
  resolution: string;
  aspect?: string;
  sizeStr: string;
  imageSizeFlag?: string;
  connectedImages?: string[];
  sourceImage?: string;
  finalMaskBlob?: Blob | null;
  nodeId?: string;
  node?: unknown;
  taskId: string;
  w: number;
  h: number;
  setHistory: (updater: (prev: any[]) => any[]) => void;
  pollMidjourneyJob: (...args: any[]) => void;
  getConnectedImageForInput: (nodeId?: string, inputType?: string) => string | null;
  getBlobFromUrl: (url: string) => Promise<Blob>;
  getBase64FromUrl: (url: string) => Promise<string>;
  getImageDimensions: (src: string) => Promise<{ w: number; h: number }>;
  blobToDataURL: (blob: Blob) => Promise<string>;
};

export const prepareImageGeneration = async ({
  baseUrl,
  apiKey,
  modelId,
  config,
  prompt,
  ratio,
  resolution,
  aspect,
  sizeStr,
  imageSizeFlag,
  connectedImages,
  sourceImage,
  finalMaskBlob,
  nodeId,
  node,
  taskId,
  w,
  h,
  setHistory,
  pollMidjourneyJob,
  getConnectedImageForInput,
  getBlobFromUrl,
  getBase64FromUrl,
  getImageDimensions,
  blobToDataURL,
}: ImageGenerationParams): Promise<any> => {
  const modelHint = `${modelId || ''} ${config?.modelName || ''} ${config?.provider || ''}`
    .toLowerCase()
    .trim();

  const isNanoBanana2 =
    modelHint.includes('nano-banana-2') ||
    modelHint.includes('nano banana 2') ||
    modelHint.includes('nano_banana_2') ||
    modelHint.includes('nanobanana2');

  const isNanoBanana = !isNanoBanana2 && (modelHint.includes('nano-banana') || modelHint.includes('nano banana'));

  const isBananaLike =
    (modelHint.includes('banana') || modelHint.includes('edit') || modelHint.includes('qwen')) &&
    !isNanoBanana2;

  const isGPTImage15 = modelHint.includes('gpt-image-1.5');
  const isOpenAIImage =
    (modelHint.includes('gpt') || modelHint.includes('gpt-image') || modelHint.includes('gpt-4o image')) &&
    !isGPTImage15;

  const isFluxKontext = modelHint.includes('flux') || modelHint.includes('flux-kontext');
  const isMidjourney = modelHint.includes('mj') || modelHint.includes('midjourney');
  const isJimeng =
    modelHint.includes('jimeng-4.5') || modelHint.includes('jimeng-4.1') || modelHint.includes('jimeng-3.1');

  if (isBananaLike || isNanoBanana || isNanoBanana2) {
    const nanoBananaRequest = await buildNanoBananaRequest({
      baseUrl,
      config,
      prompt,
      connectedImages,
      sourceImage,
      aspect,
      sizeStr,
      imageSizeFlag,
      finalMaskBlob,
      isBananaLike,
      isNanoBanana,
      isNanoBanana2,
      getBlobFromUrl,
      getBase64FromUrl,
    });
    if (nanoBananaRequest) {
      return {
        handled: false,
        ...nanoBananaRequest,
        flags: { isNanoBanana2, isGPTImage15, isOpenAIImage, isJimeng },
      };
    }
  }

  if (isGPTImage15 || isOpenAIImage) {
    const gptImageRequest = await buildGptImageRequest({
      baseUrl,
      config,
      prompt,
      connectedImages,
      sourceImage,
      finalMaskBlob,
      ratio,
      sizeStr,
      isGPTImage15,
      isOpenAIImage,
      getBlobFromUrl,
    });
    if (gptImageRequest) {
      return {
        handled: false,
        ...gptImageRequest,
        flags: { isNanoBanana2, isGPTImage15, isOpenAIImage, isJimeng },
      };
    }
  }

  if (isFluxKontext) {
    const fluxRequest = await buildFluxKontextRequest({
      baseUrl,
      config,
      prompt,
      aspect,
      sizeStr,
      connectedImages,
      sourceImage,
      finalMaskBlob,
      getBlobFromUrl,
    });
    return {
      handled: false,
      ...fluxRequest,
      flags: { isNanoBanana2, isGPTImage15, isOpenAIImage, isJimeng },
    };
  }

  if (isMidjourney) {
    await submitMidjourneyGeneration({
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
    });
    return { handled: true, flags: { isNanoBanana2, isGPTImage15, isOpenAIImage, isJimeng } };
  }

  if (isJimeng) {
    const jimengRequest = await buildJimengRequest({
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
    });
    return {
      handled: false,
      ...jimengRequest,
      flags: { isNanoBanana2, isGPTImage15, isOpenAIImage, isJimeng },
    };
  }

  const payload = {
    model: config?.modelName || modelId,
    prompt,
    n: 1,
    size: sizeStr,
    response_format: 'url',
  };
  return {
    handled: false,
    endpoint: `${baseUrl}/v1/images/generations`,
    payload,
    useMultipart: false,
    flags: { isNanoBanana2, isGPTImage15, isOpenAIImage, isJimeng },
  };
};
