import type { ProviderConfig, ModelConfig } from '../../domains/ai/types';

type TemplateContext = Record<string, unknown>;

type BuildTemplateContextInput = {
  provider?: ProviderConfig | (Record<string, unknown> & { apiKey?: string; baseUrl?: string });
  model?: ModelConfig | (Record<string, unknown> & { id?: string; modelName?: string });
  inputs?: Record<string, unknown>;
  customParams?: Record<string, unknown>;
  requestId?: string;
};

const coerceNumber = (value: unknown) => {
  if (typeof value === 'number') return value;
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return value;
    const direct = Number(trimmed);
    if (!Number.isNaN(direct)) return direct;
    // Handle values like "10s" / "15秒" / " 8 sec " by extracting the first number.
    const match = trimmed.match(/-?\d+(\.\d+)?/);
    if (match) {
      const extracted = Number(match[0]);
      return Number.isNaN(extracted) ? value : extracted;
    }
    return value;
  }
  const parsed = Number(value);
  return Number.isNaN(parsed) ? value : parsed;
};

const coerceBoolean = (value: unknown) => {
  if (typeof value === 'boolean') return value;
  if (value === null || value === undefined) return value;
  const normalized = String(value).toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  return value;
};

const resolveImageUrls = (inputs?: Record<string, unknown>) => {
  const collected: string[] = [];
  if (!inputs) return collected;
  const direct = inputs.imageUrls;
  if (Array.isArray(direct)) {
    direct.forEach((value) => {
      if (typeof value === 'string') collected.push(value);
    });
  } else if (typeof direct === 'string') {
    collected.push(direct);
  }
  if (collected.length === 0) {
    [1, 2, 3, 4].forEach((index) => {
      const key = `imageUrl${index}`;
      const value = inputs[key];
      if (typeof value === 'string') collected.push(value);
    });
  }
  if (collected.length === 0 && typeof inputs.imageUrl === 'string') {
    collected.push(inputs.imageUrl as string);
  }
  return collected;
};

const normalizeProviderContext = (provider?: BuildTemplateContextInput['provider']) => {
  if (!provider) return undefined;
  const apiKey = (provider as ProviderConfig).apiKey || (provider as Record<string, unknown>).key;
  return {
    ...provider,
    key: apiKey,
  };
};

export const buildTemplateContext = ({
  provider,
  model,
  inputs,
  customParams,
  requestId,
}: BuildTemplateContextInput): TemplateContext => {
  const providerContext = normalizeProviderContext(provider);
  const imageUrls = resolveImageUrls(inputs);
  const imageUrlMap: Record<string, unknown> = {
    imageUrls,
    imageUrl: imageUrls[0],
  };
  imageUrls.slice(0, 4).forEach((url, index) => {
    imageUrlMap[`imageUrl${index + 1}`] = url;
  });
  return {
    provider: providerContext,
    model,
    requestId,
    modelId: model?.id,
    modelName: model?.modelName || model?.id,
    ...inputs,
    ...imageUrlMap,
    ...(customParams || {}),
  };
};

export const getPathValue = (source: unknown, path: string): unknown => {
  if (!source || !path) return undefined;
  const parts = path.split('.').filter(Boolean);
  let current: unknown = source;
  for (const part of parts) {
    if (current === null || current === undefined) return undefined;
    if (Array.isArray(current)) {
      const index = Number(part);
      current = Number.isNaN(index) ? undefined : current[index];
    } else {
      current = (current as Record<string, unknown>)[part];
    }
  }
  return current;
};

const resolveVariable = (raw: string, context: TemplateContext) => {
  const trimmed = raw.trim();
  const [path, type] = trimmed.split(':').map((part) => part.trim());
  let value = getPathValue(context, path);
  if (type === 'number') value = coerceNumber(value);
  if (type === 'boolean') value = coerceBoolean(value);
  if (type === 'string' && value !== undefined && value !== null) value = String(value);
  return value;
};

export const resolveTemplateString = (value: string, context: TemplateContext) => {
  const matches = Array.from(value.matchAll(/{{\s*([^}]+?)\s*}}/g));
  if (matches.length === 0) return value;
  if (matches.length === 1 && matches[0][0] === value) {
    return resolveVariable(matches[0][1], context);
  }
  let result = value;
  matches.forEach((match) => {
    const resolved = resolveVariable(match[1], context);
    result = result.replace(match[0], resolved === undefined || resolved === null ? '' : String(resolved));
  });
  return result;
};

export const resolveTemplateValue = (value: unknown, context: TemplateContext): unknown => {
  if (typeof value === 'string') return resolveTemplateString(value, context);
  if (Array.isArray(value)) return value.map((entry) => resolveTemplateValue(entry, context));
  if (value && typeof value === 'object') {
    return Object.entries(value).reduce((acc, [key, entry]) => {
      acc[key] = resolveTemplateValue(entry, context);
      return acc;
    }, {} as Record<string, unknown>);
  }
  return value;
};
