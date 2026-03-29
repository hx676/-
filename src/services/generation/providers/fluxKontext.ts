type FluxConfig = { modelName?: string; [key: string]: unknown };

type FluxKontextParams = {
  baseUrl: string;
  config?: FluxConfig;
  prompt?: string;
  aspect?: string;
  sizeStr?: string;
  connectedImages?: string[];
  sourceImage?: string;
  finalMaskBlob?: Blob | null;
  getBlobFromUrl: (url: string) => Promise<Blob>;
};

export const buildFluxKontextRequest = async ({
  baseUrl,
  config,
  prompt,
  aspect,
  sizeStr,
  connectedImages,
  sourceImage,
  finalMaskBlob,
  getBlobFromUrl,
}: FluxKontextParams): Promise<{
  endpoint: string;
  payload: FormData | Record<string, unknown>;
  useMultipart: boolean;
}> => {
  const refs = Array.isArray(connectedImages) ? connectedImages : [];
  const hasReference = refs.length > 0 || sourceImage;

  if (!hasReference && !finalMaskBlob) {
    const endpoint = `${baseUrl}/v1/images/generations`;
    const payload = {
      model: config?.modelName || 'flux-kontext-pro',
      prompt: prompt || '',
      ...(aspect ? { aspect_ratio: aspect } : {}),
      ...(sizeStr ? { size: sizeStr } : {}),
    };
    return { endpoint, payload, useMultipart: false };
  }

  const endpoint = `${baseUrl}/v1/images/edits`;
  const formData = new FormData();
  formData.append('model', config?.modelName || 'flux-kontext-pro');
  formData.append('prompt', prompt || '');
  if (aspect) formData.append('aspect_ratio', aspect);
  if (sizeStr) formData.append('size', sizeStr);

  const images = refs.length > 0 ? refs : sourceImage ? [sourceImage] : [];
  if (images.length > 0) {
    const blobs = await Promise.all(images.map((url) => getBlobFromUrl(url)));
    blobs.forEach((blob, i) => {
      formData.append('image', blob, `flux_ref_${i}.png`);
    });
  }
  if (finalMaskBlob) {
    formData.append('mask', finalMaskBlob, 'mask.png');
  }

  return { endpoint, payload: formData, useMultipart: true };
};
