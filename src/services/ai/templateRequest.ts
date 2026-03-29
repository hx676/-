import type { RequestTemplate, ProviderConfig, ModelConfig } from '../../domains/ai/types';
import { appendQueryParams, resolveRequestUrl } from './requestUtils';
import { buildTemplateContext, resolveTemplateValue } from './templateEngine';

type TemplateRequestInput = {
  template: RequestTemplate;
  baseUrl: string;
  provider?: ProviderConfig | (Record<string, unknown> & { apiKey?: string; baseUrl?: string });
  model?: ModelConfig | (Record<string, unknown> & { id?: string; modelName?: string });
  inputs?: Record<string, unknown>;
  customParams?: Record<string, unknown>;
  requestId?: string;
};

type BuiltRequest = {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: BodyInit | null;
  rawTemplate: RequestTemplate;
  resolvedTemplate: RequestTemplate;
};

const hasBlob = (value: unknown): boolean => {
  if (!value) return false;
  if (typeof Blob !== 'undefined' && value instanceof Blob) return true;
  if (Array.isArray(value)) return value.some((entry) => hasBlob(entry));
  if (value && typeof value === 'object') {
    return Object.values(value).some((entry) => hasBlob(entry));
  }
  return false;
};

const buildFormData = (body?: Record<string, unknown>, files?: Record<string, unknown>) => {
  const formData = new FormData();
  const appendEntry = (key: string, value: unknown) => {
    if (value === undefined || value === null) return;
    if (typeof Blob !== 'undefined' && value instanceof Blob) {
      formData.append(key, value);
      return;
    }
    if (typeof value === 'object') {
      formData.append(key, JSON.stringify(value));
      return;
    }
    formData.append(key, String(value));
  };
  Object.entries(body || {}).forEach(([key, value]) => appendEntry(key, value));
  Object.entries(files || {}).forEach(([key, value]) => appendEntry(key, value));
  return formData;
};

export const buildRequestFromTemplate = ({
  template,
  baseUrl,
  provider,
  model,
  inputs,
  customParams,
  requestId,
}: TemplateRequestInput): BuiltRequest => {
  const context = buildTemplateContext({ provider, model, inputs, customParams, requestId });
  const resolved = resolveTemplateValue(template, context) as RequestTemplate;
  const rawUrl = resolveRequestUrl(baseUrl, resolved.endpoint);
  const url = appendQueryParams(rawUrl, resolved.query as Record<string, unknown>);
  const headers: Record<string, string> = {
    ...(resolved.headers || {}),
  };

  let body: BodyInit | null | undefined = undefined;
  const bodyType = resolved.bodyType || 'json';
  const resolvedBody = resolved.body as Record<string, unknown> | undefined;
  if (bodyType === 'multipart') {
    body = buildFormData(resolvedBody, resolved.files as Record<string, unknown>);
  } else if (bodyType === 'auto') {
    if (hasBlob(resolvedBody) || hasBlob(resolved.files)) {
      body = buildFormData(resolvedBody, resolved.files as Record<string, unknown>);
    } else if (resolvedBody) {
      headers['Content-Type'] = headers['Content-Type'] || 'application/json';
      body = JSON.stringify(resolvedBody);
    }
  } else if (bodyType === 'raw') {
    body = resolvedBody ? JSON.stringify(resolvedBody) : null;
  } else if (resolvedBody) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
    body = JSON.stringify(resolvedBody);
  }

  return {
    url,
    method: resolved.method || 'POST',
    headers,
    body,
    rawTemplate: template,
    resolvedTemplate: resolved,
  };
};

export const executeTemplateRequest = async (input: TemplateRequestInput) => {
  const runOnce = async (override?: Partial<RequestTemplate>) => {
    const template = override
      ? ({ ...input.template, ...override } as RequestTemplate)
      : input.template;
    const built = buildRequestFromTemplate({ ...input, template });
    const headers = { ...built.headers };
    if (built.body instanceof FormData) {
      delete headers['Content-Type'];
    }
    const response = await fetch(built.url, {
      method: built.method,
      headers,
      body: built.body,
    });
    const text = await response.text();
    let json: unknown = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch (e) {
        json = null;
      }
    }
    return { response, text, json, built };
  };

  const first = await runOnce();
  if (first.response.ok) return first;

  const isInvalidUrl =
    typeof first.text === 'string' &&
    first.text.toLowerCase().includes('invalid url') &&
    first.built?.resolvedTemplate?.endpoint?.includes('/v1/videos/generations');

  // Backward compatibility: some gateways use `/v1/video/generations` (singular) or `/v2/videos/generations`.
  if (isInvalidUrl) {
    const rawEndpoint = first.built.resolvedTemplate.endpoint;
    const candidates = ['/v1/video/generations', '/v2/videos/generations'];
    for (const nextEndpoint of candidates) {
      const patchedEndpoint = rawEndpoint.includes('/v1/videos/generations')
        ? rawEndpoint.replace('/v1/videos/generations', nextEndpoint)
        : nextEndpoint;
      const retried = await runOnce({ endpoint: patchedEndpoint });
      if (retried.response.ok) return retried;
    }
  }

  return first;
};
