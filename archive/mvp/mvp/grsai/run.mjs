const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const required = (name) => {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Missing required env var: ${name}`);
  }
  return value.trim();
};

const baseUrl = (process.env.GRSAI_BASE_URL || 'https://grsai.dakka.com.cn').replace(/\/+$/, '');
const apiKey = required('GRSAI_API_KEY');
const model = (process.env.GRSAI_MODEL || 'nano-banana-fast').trim();
const prompt = required('GRSAI_PROMPT');
const aspectRatio = (process.env.GRSAI_RATIO || '1:1').trim();
const imageSize = (process.env.GRSAI_SIZE || '1K').trim();
const webhook = process.env.GRSAI_WEBHOOK || '-1';
const shutProgress = /^true$/i.test(process.env.GRSAI_SHUT_PROGRESS || 'false');
const pollIntervalMs = Number(process.env.GRSAI_POLL_INTERVAL_MS || '1500');
const maxAttempts = Number(process.env.GRSAI_MAX_ATTEMPTS || '200');

const urls = (process.env.GRSAI_URLS || '')
  .split(',')
  .map((entry) => entry.trim())
  .filter(Boolean);

const headers = {
  Authorization: `Bearer ${apiKey}`,
  'Content-Type': 'application/json',
};

const createPayload = {
  model,
  prompt,
  aspectRatio,
  imageSize,
  urls,
  webHook: webhook,
  shutProgress,
};

const pretty = (value) => JSON.stringify(value, null, 2);

const createRequest = async () => {
  const response = await fetch(`${baseUrl}/v1/draw/nano-banana`, {
    method: 'POST',
    headers,
    body: JSON.stringify(createPayload),
  });

  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  return { response, text, json };
};

const extractRequestId = (payload) => {
  if (!payload || typeof payload !== 'object') return null;
  return payload?.data?.id || payload?.id || null;
};

const pollResult = async (requestId) => {
  const response = await fetch(`${baseUrl}/v1/draw/result`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ id: requestId }),
  });

  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  return { response, text, json };
};

const extractStatus = (payload) => payload?.data?.status || payload?.status || '';
const extractError = (payload) =>
  payload?.data?.error || payload?.error || payload?.data?.failure_reason || payload?.failure_reason || '';
const extractUrls = (payload) => {
  const results = payload?.data?.results || payload?.results || [];
  if (!Array.isArray(results)) return [];
  return results
    .map((entry) => (entry && typeof entry === 'object' ? entry.url : null))
    .filter((value) => typeof value === 'string' && value.length > 0);
};

const main = async () => {
  console.log('[grsai] create payload');
  console.log(pretty(createPayload));

  const created = await createRequest();
  console.log('[grsai] create status:', created.response.status);
  console.log('[grsai] create response:');
  console.log(created.json ? pretty(created.json) : created.text);

  if (!created.response.ok) {
    throw new Error(`Create request failed: ${created.response.status}`);
  }

  const requestId = extractRequestId(created.json);
  if (!requestId) {
    throw new Error('Create response did not contain request id');
  }

  console.log('[grsai] request id:', requestId);

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const polled = await pollResult(requestId);
    const status = extractStatus(polled.json);
    const error = extractError(polled.json);
    const urls = extractUrls(polled.json);

    console.log(`[grsai] poll ${attempt}/${maxAttempts}: status=${status || 'unknown'} urls=${urls.length}`);

    if (status === 'succeeded' && urls.length > 0) {
      console.log('[grsai] success');
      console.log(pretty({ requestId, status, urls, raw: polled.json }));
      return;
    }

    if (status === 'failed' || status === 'error' || status === 'canceled') {
      throw new Error(`Async task failed: ${error || status}`);
    }

    await sleep(pollIntervalMs);
  }

  throw new Error(`Async task timeout after ${maxAttempts} attempts`);
};

main().catch((error) => {
  console.error('[grsai] error:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
