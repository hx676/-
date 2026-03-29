import { combineImageBlobsToCollage } from '../../utils/imageUtils';

type NanoBananaConfig = { modelName?: string;[key: string]: unknown };

type NanoBananaParams = {
  baseUrl: string;
  config?: NanoBananaConfig;
  prompt?: string;
  connectedImages?: string[];
  sourceImage?: string;
  aspect?: string;
  sizeStr?: string;
  imageSizeFlag?: string;
  finalMaskBlob?: Blob | null;
  isBananaLike: boolean;
  isNanoBanana: boolean;
  isNanoBanana2: boolean;
  getBlobFromUrl: (url: string) => Promise<Blob>;
  getBase64FromUrl: (url: string) => Promise<string>;
};

export const buildNanoBananaRequest = async ({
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
}: NanoBananaParams): Promise<{
  endpoint: string;
  payload: FormData | Record<string, unknown>;
  useMultipart: boolean;
} | null> => {
  const refs = Array.isArray(connectedImages) ? connectedImages : [];
  const hasReferenceImage = refs.length > 0 || !!sourceImage;
  const normalizedBaseUrl = (baseUrl || '').toLowerCase();
  const useRawBase64Json = normalizedBaseUrl.includes('bltcy') || (config as any)?.useRawBase64Json === true;

  const toJsonImageValue = async (ref: string) => {
    const trimmed = String(ref || '').trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      // Don't send loopback/local URLs to the backend (it can't fetch them); embed as base64 instead.
      if (/^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:|\/|$)/i.test(trimmed)) {
        const b64 = await getBase64FromUrl(trimmed);
        if (!b64) return null;
        return useRawBase64Json ? b64 : `data:image/png;base64,${b64}`;
      }
      return trimmed;
    }
    if (trimmed.startsWith('data:')) {
      const b64 = trimmed.split(',')[1] || '';
      if (!b64) return null;
      return useRawBase64Json ? b64 : `data:image/png;base64,${b64}`;
    }
    const b64 = await getBase64FromUrl(trimmed);
    if (!b64) return null;
    return useRawBase64Json ? b64 : `data:image/png;base64,${b64}`;
  };

  const modelHint = `${config?.modelName || ''} ${(config as any)?.provider || ''}`.toLowerCase();
  const isGoogleImageLike =
    modelHint.includes('gemini') ||
    modelHint.includes('imagen') ||
    modelHint.includes('flash-image') ||
    modelHint.includes('generatecontent');

  // Some gateways (including the one in your Apifox doc) forward requests to Gemini GenerateContent,
  // where `aspect_ratio` must be one of a stricter enum set.
  const googleAllowedAspectRatios = [
    '1:1',
    '1:4',
    '1:8',
    '2:3',
    '3:2',
    '3:4',
    '4:1',
    '4:3',
    '4:5',
    '5:4',
    '8:1',
    '9:16',
    '16:9',
    '21:9',
  ];

  const nanoAllowedAspectRatios = [
    '1:1',
    '1:2',
    '2:1',
    '2:3',
    '3:2',
    '3:4',
    '4:3',
    '4:5',
    '5:4',
    '9:16',
    '16:9',
    '9:21',
    '21:9',
  ];

  const parseRatio = (r: string) => {
    const m = /^(\d+)\s*:\s*(\d+)$/.exec(String(r || '').trim());
    if (!m) return null;
    const a = Number(m[1]);
    const b = Number(m[2]);
    if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) return null;
    return a / b;
  };

  const pickClosestAllowedRatio = (ratio: string, allowed: string[]) => {
    const v = parseRatio(ratio);
    if (!v) return '1:1';
    let best = allowed[0] || '1:1';
    let bestDiff = Number.POSITIVE_INFINITY;
    for (const cand of allowed) {
      const cv = parseRatio(cand);
      if (!cv) continue;
      const diff = Math.abs(cv - v);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = cand;
      }
    }
    return best || '1:1';
  };

  const normalizeAspectRatio = (ratio: string | undefined): string | undefined => {
    if (!ratio) return undefined;
    const r = String(ratio).trim();
    if (!r || r === 'Auto') return undefined;

    const allowed = isGoogleImageLike ? googleAllowedAspectRatios : nanoAllowedAspectRatios;
    if (allowed.includes(r)) return r;

    // Common mappings for UI ratios that some gateways don't accept as-is.
    if (isGoogleImageLike) {
      if (r === '1:2') return '9:16';
      if (r === '2:1') return '16:9';
      if (r === '9:21') return '9:16';
    }

    return pickClosestAllowedRatio(r, allowed);
  };

  const validAspect = normalizeAspectRatio(aspect);

  if (refs.length > 0 && isBananaLike) {
    const endpoint = `${baseUrl}/v1/images/edits`;
    const formData = new FormData();
    formData.append('model', config?.modelName || 'nano-banana');
    formData.append('prompt', prompt || 'enhance');
    formData.append('n', '1');
    formData.append('size', sizeStr);
    if (validAspect) formData.append('aspect_ratio', validAspect);
    if (imageSizeFlag) formData.append('image_size', imageSizeFlag);

    const blobPromises = refs.map((url) => getBlobFromUrl(url));
    const blobs = await Promise.all(blobPromises);
    blobs.forEach((blob, i) => {
      formData.append('image', blob, `input_${i}.png`);
    });

    if (finalMaskBlob) {
      formData.append('mask', finalMaskBlob, 'mask.png');
    }

    return { endpoint, payload: formData, useMultipart: true };
  }

  if (isNanoBanana) {
    const preferMultipartEdits = (config as any)?.preferMultipartEdits === true;
    const preferGenerationsWithImageArray =
      (config as any)?.preferGenerationsWithImageArray === true ||
      (!preferMultipartEdits && normalizedBaseUrl.includes('bltcy'));

    if (finalMaskBlob) {
      const endpoint = `${baseUrl}/v1/images/edits`;
      const formData = new FormData();
      formData.append('model', config?.modelName || 'nano-banana');
      formData.append('prompt', prompt || 'enhance');
      formData.append('n', '1');
      if (sizeStr) formData.append('size', sizeStr);
      if (validAspect) formData.append('aspect_ratio', validAspect);
      if (imageSizeFlag) formData.append('image_size', imageSizeFlag);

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
    }

    if (hasReferenceImage && preferGenerationsWithImageArray) {
      const endpoint = `${baseUrl}/v1/images/generations`;
      const jsonBody: Record<string, any> = {
        model: config?.modelName || 'nano-banana',
        prompt: prompt || '',
        response_format: 'url',
        ...(validAspect ? { aspect_ratio: validAspect } : {}),
        ...(sizeStr ? { size: sizeStr } : {}),
      };

      const activeRefs = refs.length > 0 ? refs : sourceImage ? [sourceImage] : [];
      if (activeRefs.length > 0) {
        const images: any[] = [];
        for (const ref of activeRefs) {
          const v = await toJsonImageValue(ref);
          if (v) images.push(v);
        }
        if (images.length > 0) jsonBody.image = images;
      }

      return { endpoint, payload: jsonBody, useMultipart: false };
    }

    if (hasReferenceImage) {
      const endpoint = `${baseUrl}/v1/images/edits`;
      const formData = new FormData();
      formData.append('model', config?.modelName || 'nano-banana');
      formData.append('prompt', prompt || 'enhance');
      formData.append('n', '1');
      if (sizeStr) formData.append('size', sizeStr);
      if (validAspect) formData.append('aspect_ratio', validAspect);
      if (imageSizeFlag) formData.append('image_size', imageSizeFlag);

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

      return { endpoint, payload: formData, useMultipart: true };
    }

    const endpoint = `${baseUrl}/v1/images/generations`;
    const jsonBody: Record<string, any> = {
      model: config?.modelName || 'nano-banana',
      prompt: prompt || '',
      response_format: 'url',
      ...(validAspect ? { aspect_ratio: validAspect } : {}),
      ...(sizeStr ? { size: sizeStr } : {}),
    };

    if (refs.length > 0 || sourceImage) {
      const activeRefs = refs.length > 0 ? refs : (sourceImage ? [sourceImage] : []);
      const images = [];
      for (const ref of activeRefs) {
        const trimmed = ref.trim();
        if (trimmed.startsWith('http') || trimmed.startsWith('data:')) {
          images.push(trimmed);
        } else {
          const b64 = await getBase64FromUrl(trimmed);
          images.push(`data:image/png;base64,${b64}`);
        }
      }
      jsonBody.image = images;
    }

    return { endpoint, payload: jsonBody, useMultipart: false };
  }

  if (isNanoBanana2) {
    const useAsync = (config as any)?.forceAsync === true || (config as any)?.useAsync === true;
    // NOTE: Some OpenAI-compatible gateways ignore JSON `image:[...]` on `/images/generations`.
    // Prefer multipart `/images/edits` for any reference-image (and/or mask) to ensure images reach the backend.
    const preferMultipartEdits = (config as any)?.preferMultipartEdits === true;
    const preferGenerationsWithImageArray =
      (config as any)?.preferGenerationsWithImageArray === true ||
      (!preferMultipartEdits && normalizedBaseUrl.includes('bltcy'));

    if (finalMaskBlob) {
      const endpoint = `${baseUrl}/v1/images/edits${useAsync ? '?async=true' : ''}`;
      const formData = new FormData();
      formData.append('model', config?.modelName || 'nano-banana-2');
      formData.append('prompt', prompt || '');
      formData.append('n', '1');
      formData.append('response_format', 'url');
      if (sizeStr) formData.append('size', sizeStr);
      if (validAspect) formData.append('aspect_ratio', validAspect);
      if (imageSizeFlag) formData.append('image_size', imageSizeFlag);

      if (refs.length > 0) {
        const blobPromises = refs.map((url) => getBlobFromUrl(url));
        const blobs = await Promise.all(blobPromises);
        // Default to sending multiple `image` parts (matches the gateway docs).
        // Enable merging only when explicitly requested via config.
        const mergeReferenceImages = (config as any)?.mergeReferenceImages === true;
        if (mergeReferenceImages && blobs.length > 1) {
          const collageBlob = await combineImageBlobsToCollage(blobs, { maxSide: 2048 });
          formData.append('image', collageBlob, 'input_collage.png');
        } else {
          blobs.forEach((blob, i) => {
            formData.append('image', blob, `input_${i}.png`);
          });
        }
      } else if (sourceImage) {
        const blob = await getBlobFromUrl(sourceImage);
        formData.append('image', blob, 'input.png');
      }

      if (finalMaskBlob) {
        formData.append('mask', finalMaskBlob, 'mask.png');
      }
      return { endpoint, payload: formData, useMultipart: true };
    }

    if (hasReferenceImage && !preferGenerationsWithImageArray) {
      const endpoint = `${baseUrl}/v1/images/edits${useAsync ? '?async=true' : ''}`;
      const formData = new FormData();
      formData.append('model', config?.modelName || 'nano-banana-2');
      formData.append('prompt', prompt || '');
      formData.append('n', '1');
      formData.append('response_format', 'url');
      if (sizeStr) formData.append('size', sizeStr);
      if (validAspect) formData.append('aspect_ratio', validAspect);
      if (imageSizeFlag) formData.append('image_size', imageSizeFlag);

      if (refs.length > 0) {
        const blobs = await Promise.all(refs.map((url) => getBlobFromUrl(url)));
        const mergeReferenceImages = (config as any)?.mergeReferenceImages === true;
        if (mergeReferenceImages && blobs.length > 1) {
          const collageBlob = await combineImageBlobsToCollage(blobs, { maxSide: 2048 });
          formData.append('image', collageBlob, 'input_collage.png');
        } else {
          blobs.forEach((blob, i) => {
            formData.append('image', blob, `input_${i}.png`);
          });
        }
      } else if (sourceImage) {
        const blob = await getBlobFromUrl(sourceImage);
        formData.append('image', blob, 'input.png');
      }

      return { endpoint, payload: formData, useMultipart: true };
    }

    const endpoint = `${baseUrl}/v1/images/generations${useAsync ? '?async=true' : ''}`;
    const jsonBody: Record<string, any> = {
      model: config?.modelName || 'nano-banana-2',
      prompt: prompt || '',
      response_format: 'url',
      ...(validAspect ? { aspect_ratio: validAspect } : {}),
      ...(imageSizeFlag ? { image_size: imageSizeFlag } : {}),
      ...(sizeStr ? { size: sizeStr } : {}),
    };

    if (refs.length > 0 || sourceImage) {
      const activeRefs = refs.length > 0 ? refs : sourceImage ? [sourceImage] : [];
      const images: any[] = [];
      for (const ref of activeRefs) {
        const v = await toJsonImageValue(ref);
        if (v) images.push(v);
      }
      if (images.length > 0) jsonBody.image = images;
    }

    return { endpoint, payload: jsonBody, useMultipart: false };
  }

  return null;
};
