import { backendRequest } from './backendClient';

type UploadAssetResponse = {
  url?: string;
  urls?: string[];
  outputUrls?: string[];
};

export const uploadAssetDataUrl = async (dataUrl: string) => {
  const response = await backendRequest<UploadAssetResponse>('/assets/upload', {
    method: 'POST',
    body: { dataUrl },
  });
  return response.url || response.urls?.[0] || response.outputUrls?.[0] || null;
};
