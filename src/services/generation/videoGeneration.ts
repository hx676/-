import { buildSoraVideoRequest } from './providers/sora';
import { submitVeoGeneration } from './providers/veo';
import { submitGrokGeneration } from './providers/grok';

type ApiConfigLike = {
  modelName?: string;
  provider?: string;
  [key: string]: unknown;
};

type VideoGenerationParams = {
  baseUrl: string;
  apiKey: string;
  modelId: string;
  config?: ApiConfigLike;
  prompt?: string;
  ratio: string;
  resolution: string;
  duration: string;
  sourceImage?: string;
  connectedImages?: string[];
  nodeId?: string;
  nodesMap?: Map<string, any>;
  options?: Record<string, unknown>;
  node?: unknown;
  getConnectedImageForInput: (nodeId?: string, inputType?: string) => string | null;
  getImageDimensions: (src: string) => Promise<{ w: number; h: number }>;
  resizeImageForVeo: (imageUrl: string, maxWidth?: number, maxHeight?: number) => Promise<string>;
  getBase64FromUrl: (url: string) => Promise<string>;
  getBlobFromUrl: (url: string) => Promise<Blob>;
  normalizeImageBlobToSize: (
    blob: Blob,
    targetW: number,
    targetH: number,
    mime?: string,
  ) => Promise<Blob>;
  setHistory: (updater: (prev: any[]) => any[]) => void;
  pollVeoJob: (...args: any[]) => void;
  pollSoraJob: (...args: any[]) => void;
  taskId: string;
  w: number;
  h: number;
};

export const prepareVideoGeneration = async ({
  baseUrl,
  apiKey,
  modelId,
  config,
  prompt,
  ratio,
  resolution,
  duration,
  sourceImage,
  connectedImages,
  nodeId,
  nodesMap,
  options,
  node,
  getConnectedImageForInput,
  getImageDimensions,
  resizeImageForVeo,
  getBase64FromUrl,
  getBlobFromUrl,
  normalizeImageBlobToSize,
  setHistory,
  pollVeoJob,
  pollSoraJob,
  taskId,
  w,
  h,
}: VideoGenerationParams): Promise<any> => {
  if (modelId.includes('veo')) {
    await submitVeoGeneration({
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
    });
    return { handled: true };
  }

  if (modelId.includes('grok')) {
    await submitGrokGeneration({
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
    });
    return { handled: true };
  }

  if (modelId.includes('sora')) {
    const soraRequest = await buildSoraVideoRequest({
      baseUrl,
      config,
      modelId,
      prompt,
      ratio,
      w,
      h,
      duration,
      sourceImage,
      options,
      node,
      getBlobFromUrl,
      normalizeImageBlobToSize,
    });
    return {
      handled: false,
      endpoint: soraRequest.endpoint,
      body: soraRequest.body,
      sizeStr: soraRequest.sizeStr,
      w: soraRequest.w,
      h: soraRequest.h,
    };
  }

  return { handled: false };
};
