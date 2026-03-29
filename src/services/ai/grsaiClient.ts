export type GrsaiCreatePayload = {
  model: string;
  prompt: string;
  aspectRatio: string;
  imageSize: string;
  urls: string[];
  webHook: string;
  shutProgress: boolean;
};

export type GrsaiResultItem = {
  url?: string;
  content?: string;
};

export type GrsaiResultPayload = {
  code?: number;
  msg?: string;
  data?: {
    id?: string;
    results?: GrsaiResultItem[];
    progress?: number;
    status?: string;
    failure_reason?: string;
    error?: string;
  };
  id?: string;
  results?: GrsaiResultItem[];
  progress?: number;
  status?: string;
  failure_reason?: string;
  error?: string;
};

export type GrsaiPollOptions = {
  pollIntervalMs?: number;
  maxAttempts?: number;
  onProgress?: (payload: GrsaiResultPayload) => void;
};

const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

const trimBaseUrl = (baseUrl: string) => baseUrl.replace(/\/+$/, '');

const parseJson = async (response: Response) => {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(text || `Invalid JSON response (${response.status})`);
  }
};

const getHeaders = (apiKey: string) => ({
  Authorization: `Bearer ${apiKey}`,
  'Content-Type': 'application/json',
});

export const extractGrsaiRequestId = (payload: GrsaiResultPayload | null) => {
  if (!payload || typeof payload !== 'object') return '';
  return payload.data?.id || payload.id || '';
};

export const extractGrsaiStatus = (payload: GrsaiResultPayload | null) => {
  if (!payload || typeof payload !== 'object') return '';
  return payload.data?.status || payload.status || '';
};

export const extractGrsaiProgress = (payload: GrsaiResultPayload | null) => {
  if (!payload || typeof payload !== 'object') return 0;
  const value = payload.data?.progress ?? payload.progress ?? 0;
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
};

export const extractGrsaiError = (payload: GrsaiResultPayload | null) => {
  if (!payload || typeof payload !== 'object') return '';
  return (
    payload.data?.error ||
    payload.error ||
    payload.data?.failure_reason ||
    payload.failure_reason ||
    payload.msg ||
    ''
  );
};

export const extractGrsaiUrls = (payload: GrsaiResultPayload | null) => {
  if (!payload || typeof payload !== 'object') return [] as string[];
  const list = payload.data?.results || payload.results || [];
  if (!Array.isArray(list)) return [] as string[];
  return list
    .map((item) => (item && typeof item === 'object' ? item.url : ''))
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
};

export const createGrsaiImageJob = async (
  baseUrl: string,
  apiKey: string,
  payload: GrsaiCreatePayload,
) => {
  const response = await fetch(`${trimBaseUrl(baseUrl)}/v1/draw/nano-banana`, {
    method: 'POST',
    headers: getHeaders(apiKey),
    body: JSON.stringify(payload),
  });
  const json = (await parseJson(response)) as GrsaiResultPayload | null;
  if (!response.ok) {
    throw new Error(extractGrsaiError(json) || `GRSAI create failed (${response.status})`);
  }
  return json;
};

export const fetchGrsaiImageJobResult = async (
  baseUrl: string,
  apiKey: string,
  requestId: string,
) => {
  const response = await fetch(`${trimBaseUrl(baseUrl)}/v1/draw/result`, {
    method: 'POST',
    headers: getHeaders(apiKey),
    body: JSON.stringify({ id: requestId }),
  });
  const json = (await parseJson(response)) as GrsaiResultPayload | null;
  if (!response.ok) {
    throw new Error(extractGrsaiError(json) || `GRSAI poll failed (${response.status})`);
  }
  return json;
};

export const pollGrsaiImageJob = async (
  baseUrl: string,
  apiKey: string,
  requestId: string,
  options: GrsaiPollOptions = {},
) => {
  const pollIntervalMs = options.pollIntervalMs ?? 1500;
  const maxAttempts = options.maxAttempts ?? 200;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const payload = await fetchGrsaiImageJobResult(baseUrl, apiKey, requestId);
    options.onProgress?.(payload);

    const status = extractGrsaiStatus(payload);
    if (status === 'succeeded') {
      return payload;
    }
    if (status === 'failed' || status === 'error' || status === 'canceled') {
      throw new Error(extractGrsaiError(payload) || `GRSAI task failed: ${status}`);
    }

    await sleep(pollIntervalMs);
  }

  throw new Error(`GRSAI task timeout after ${maxAttempts} attempts`);
};
