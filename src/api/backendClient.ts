const trimTrailingSlash = (value?: string) => (value || '').replace(/\/+$/, '');

const envBackendUrl =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_BACKEND_URL
    ? String(import.meta.env.VITE_BACKEND_URL).trim()
    : '';

export const DEFAULT_BACKEND_URL = trimTrailingSlash(envBackendUrl) || '/api';

export type BackendRequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
};

export class BackendError extends Error {
  status: number;
  payload: unknown;

  constructor(message: string, status: number, payload: unknown) {
    super(message);
    this.name = 'BackendError';
    this.status = status;
    this.payload = payload;
  }
}

const buildUrl = (path: string) => {
  const base = DEFAULT_BACKEND_URL;
  if (/^https?:\/\//i.test(path)) return path;
  if (!path) return base;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
};

const parseResponse = async (response: Response) => {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
};

export const backendRequest = async <T = unknown>(
  path: string,
  options: BackendRequestOptions = {},
): Promise<T> => {
  const { method = 'GET', body, headers = {}, signal } = options;
  const hasJsonBody = body !== undefined && !(body instanceof FormData);
  const requestHeaders: Record<string, string> = { ...headers };
  if (hasJsonBody) {
    requestHeaders['Content-Type'] = requestHeaders['Content-Type'] || 'application/json';
  }

  const response = await fetch(buildUrl(path), {
    method,
    headers: requestHeaders,
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    signal,
  });

  const payload = await parseResponse(response);
  if (!response.ok) {
    const message =
      (payload &&
      typeof payload === 'object' &&
      'message' in payload &&
      typeof payload.message === 'string'
        ? payload.message
        : null) ||
      (typeof payload === 'string' && payload.trim() ? payload : null) ||
      `Request failed: ${response.status}`;
    throw new BackendError(message, response.status, payload);
  }

  return payload as T;
};
