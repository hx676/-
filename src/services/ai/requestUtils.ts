const trimTrailingSlash = (value?: string) => (value || '').replace(/\/+$/, '');

export const normalizeBaseUrl = (value?: string) => trimTrailingSlash(value);

export const resolveRequestUrl = (baseUrl: string, endpoint: string) => {
  const cleanBase = normalizeBaseUrl(baseUrl);
  const target = !endpoint
    ? cleanBase
    : endpoint.startsWith('http')
      ? endpoint
      : `${cleanBase}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  return target;
};

export const appendQueryParams = (url: string, query?: Record<string, unknown>) => {
  if (!query || Object.keys(query).length === 0) return url;
  const [base, existingQuery] = url.split('?');
  const params = new URLSearchParams(existingQuery || '');
  Object.entries(query).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    params.set(key, String(value));
  });
  const suffix = params.toString();
  return suffix ? `${base}?${suffix}` : base;
};
