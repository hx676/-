type GptImageConfig = { modelName?: string; provider?: string;[key: string]: unknown };

type GptImageParams = {
  baseUrl: string;
  config?: GptImageConfig;
  prompt?: string;
  connectedImages?: string[];
  sourceImage?: string;
  finalMaskBlob?: Blob | null;
  ratio?: string;
  sizeStr?: string;
  isGPTImage15: boolean;
  isOpenAIImage: boolean;
  getBlobFromUrl: (url: string) => Promise<Blob>;
};

// Google Imagen 3 等模型严格要求 aspect_ratio 只能是指定的枚举值
// 允许的值: '1:1', '1:4', '1:8', '2:3', '3:2', '3:4', '4:1', '4:3', '4:5', '5:4', '8:1', '9:16', '16:9', '21:9'
const normalizeGoogleAspectRatio = (r: string): string => {
  const allowed = [
    '1:1', '1:4', '1:8', '2:3', '3:2', '3:4', '4:1', '4:3', '4:5', '5:4', '8:1', '9:16', '16:9', '21:9'
  ];
  if (allowed.includes(r)) return r;

  // 尝试做一些容错映射 (目前画布主要支持 '1:1', '16:9', '9:16', '3:4', '4:3', '2:3', '3:2', '1:2', '2:1', '1:4', '1:8', '4:1', '8:1')
  // 如果是 '1:2'，Google不支持，映射到接近的 '1:4' 或 '9:16'，这里映射为 '1:4' 因为目前 UI 加入了 1:4 这个选项
  if (r === '1:2') return '9:16';
  if (r === '2:1') return '16:9';

  // 默认 fallback 返回 1:1 防止报错
  return '1:1';
};

export const buildGptImageRequest = async ({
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
}: GptImageParams): Promise<{
  endpoint: string;
  payload: FormData | Record<string, unknown>;
  useMultipart: boolean;
} | null> => {
  if (!isGPTImage15 && !isOpenAIImage) return null;

  const refs = Array.isArray(connectedImages) ? connectedImages : [];
  const hasReferenceImage = refs.length > 0 || sourceImage;
  const useAsync = true;
  const normalizedBaseUrl = (baseUrl || '').toLowerCase();
  const isOfficialOpenAI =
    normalizedBaseUrl.includes('api.openai.com') || normalizedBaseUrl.includes('openai.azure.com');
  const preferMultipartEdits = (config as any)?.preferMultipartEdits === true;
  // Many OpenAI-compatible gateways either ignore or partially support JSON `image:[...]` inputs,
  // especially when passing URLs. For reference-image workflows we prefer multipart `/images/edits`
  // by default to ensure the image bytes actually reach the backend.
  const allowJsonImageInput = (config as any)?.allowJsonImageInput === true;
  const canUseJsonImageInput =
    allowJsonImageInput && !finalMaskBlob && !preferMultipartEdits && !isOfficialOpenAI;

  if (isGPTImage15) {
    if (!hasReferenceImage) {
      const endpoint = `${baseUrl}/v1/images/generations${useAsync ? '?async=true' : ''}`;
      const jsonBody: Record<string, any> = {
        model: config?.modelName || 'gpt-image-1.5',
        prompt: prompt || '',
        n: 1,
        size: sizeStr,
        response_format: 'url',
      };
      if (ratio && ratio !== 'Auto') {
        jsonBody.aspect_ratio = normalizeGoogleAspectRatio(ratio);
      }
      return { endpoint, payload: jsonBody, useMultipart: false };
    }

    if (hasReferenceImage && canUseJsonImageInput) {
      const endpoint = `${baseUrl}/v1/images/generations${useAsync ? '?async=true' : ''}`;
      const activeRefs = refs.length > 0 ? refs : sourceImage ? [sourceImage] : [];
      const images = activeRefs.map((v) => String(v || '').trim()).filter(Boolean);
      const jsonBody: Record<string, any> = {
        model: config?.modelName || 'gpt-image-1.5',
        prompt: prompt || '',
        n: 1,
        response_format: 'url',
        image: images,
      };
      if (sizeStr && sizeStr !== 'auto') {
        jsonBody.size = sizeStr;
      } else {
        jsonBody.size = 'auto';
      }
      if (ratio && ratio !== 'Auto') {
        jsonBody.aspect_ratio = normalizeGoogleAspectRatio(ratio);
      }
      return { endpoint, payload: jsonBody, useMultipart: false };
    }

    const endpoint = `${baseUrl}/v1/images/edits${useAsync ? '?async=true' : ''}`;
    const formData = new FormData();

    if (refs.length > 0) {
      const blobPromises = refs.map((url) => getBlobFromUrl(url));
      const blobs = await Promise.all(blobPromises);
      blobs.forEach((blob, i) => {
        formData.append('image', blob, `input_${i}.png`);
      });
    } else if (sourceImage) {
      const blob = await getBlobFromUrl(sourceImage);
      formData.append('image', blob, 'input.png');
    }

    formData.append('prompt', prompt || '');
    formData.append('model', config?.modelName || 'gpt-image-1.5');
    formData.append('n', '1');
    formData.append('response_format', 'url');

    if (sizeStr && sizeStr !== 'auto') {
      formData.append('size', sizeStr);
    } else {
      formData.append('size', 'auto');
    }

    if (finalMaskBlob) {
      formData.append('mask', finalMaskBlob, 'mask.png');
    }

    return { endpoint, payload: formData, useMultipart: true };
  }

  if (!hasReferenceImage) {
    const endpoint = `${baseUrl}/v1/images/generations${useAsync ? '?async=true' : ''}`;
    const jsonBody: Record<string, any> = {
      model: config?.modelName || 'gpt-4o-image',
      prompt: prompt || '',
      n: 1,
      response_format: 'url',
    };

    if (sizeStr && sizeStr !== 'auto') {
      jsonBody.size = sizeStr;
    } else {
      jsonBody.size = 'auto';
    }

    if (ratio && ratio !== 'Auto') {
      jsonBody.aspect_ratio = ratio;
    }

    return { endpoint, payload: jsonBody, useMultipart: false };
  }

  if (hasReferenceImage && canUseJsonImageInput) {
    const endpoint = `${baseUrl}/v1/images/generations${useAsync ? '?async=true' : ''}`;
    const activeRefs = refs.length > 0 ? refs : sourceImage ? [sourceImage] : [];
    const images = activeRefs.map((v) => String(v || '').trim()).filter(Boolean);
    const jsonBody: Record<string, any> = {
      model: config?.modelName || 'gpt-4o-image',
      prompt: prompt || '',
      n: 1,
      response_format: 'url',
      image: images,
    };

    if (sizeStr && sizeStr !== 'auto') {
      jsonBody.size = sizeStr;
    } else {
      jsonBody.size = 'auto';
    }

    if (ratio && ratio !== 'Auto') {
      jsonBody.aspect_ratio = ratio;
    }

    return { endpoint, payload: jsonBody, useMultipart: false };
  }

  const endpoint = `${baseUrl}/v1/images/edits${useAsync ? '?async=true' : ''}`;
  const formData = new FormData();
  formData.append('model', config?.modelName || 'gpt-4o-image');
  formData.append('prompt', prompt || '');
  formData.append('n', '1');
  formData.append('response_format', 'url');

  if (sizeStr && sizeStr !== 'auto') {
    formData.append('size', sizeStr);
  } else {
    formData.append('size', 'auto');
  }

  if (ratio && ratio !== 'Auto') {
    formData.append('aspect_ratio', normalizeGoogleAspectRatio(ratio));
  }

  if (refs.length > 0) {
    const blobPromises = refs.map((url) => getBlobFromUrl(url));
    const blobs = await Promise.all(blobPromises);
    blobs.forEach((blob, i) => {
      formData.append('image', blob, `input_${i}.png`);
    });
  } else if (sourceImage) {
    const blob = await getBlobFromUrl(sourceImage);
    formData.append('image', blob, 'input.png');
  }

  if (finalMaskBlob) {
    formData.append('mask', finalMaskBlob, 'mask.png');
  }

  return { endpoint, payload: formData, useMultipart: true };
};
