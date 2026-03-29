export type GrsaiChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type GrsaiChatRequest = {
  model: string;
  stream: boolean;
  messages: GrsaiChatMessage[];
};

type StreamHandlers = {
  onChunk?: (text: string) => void;
};

const trimBaseUrl = (baseUrl: string) => baseUrl.replace(/\/+$/, '');

const getHeaders = (apiKey: string) => ({
  Authorization: `Bearer ${apiKey}`,
  'Content-Type': 'application/json',
});

const extractMessageContent = (payload: any) => {
  if (typeof payload?.choices?.[0]?.message?.content === 'string') {
    return payload.choices[0].message.content;
  }
  if (typeof payload?.choices?.[0]?.delta?.content === 'string') {
    return payload.choices[0].delta.content;
  }
  return '';
};

const parseLinePayload = (line: string) => {
  const normalized = line.startsWith('data:') ? line.slice(5).trim() : line.trim();
  if (!normalized || normalized === '[DONE]') return null;
  try {
    return JSON.parse(normalized);
  } catch {
    return null;
  }
};

const readStreamText = async (response: Response, handlers: StreamHandlers = {}) => {
  if (!response.body) {
    throw new Error('GRSAI chat stream body is empty');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let output = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const parts = buffer.split(/\r?\n/);
    buffer = parts.pop() || '';

    for (const part of parts) {
      const payload = parseLinePayload(part);
      if (!payload) continue;
      const chunk = extractMessageContent(payload);
      if (!chunk) continue;
      output += chunk;
      handlers.onChunk?.(output);
    }
  }

  const tailPayload = parseLinePayload(buffer);
  if (tailPayload) {
    const chunk = extractMessageContent(tailPayload);
    if (chunk) {
      output += chunk;
      handlers.onChunk?.(output);
    }
  } else if (!output && buffer.trim()) {
    try {
      const directPayload = JSON.parse(buffer);
      const chunk = extractMessageContent(directPayload);
      if (chunk) {
        output += chunk;
        handlers.onChunk?.(output);
      }
    } catch {
      // ignore tail parse failure
    }
  }

  return output.trim();
};

export const requestGrsaiChat = async (
  baseUrl: string,
  apiKey: string,
  payload: GrsaiChatRequest,
  handlers: StreamHandlers = {},
) => {
  const response = await fetch(`${trimBaseUrl(baseUrl)}/v1/chat/completions`, {
    method: 'POST',
    headers: getHeaders(apiKey),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `GRSAI chat failed (${response.status})`);
  }

  if (payload.stream) {
    const text = await readStreamText(response, handlers);
    if (!text) {
      throw new Error('GRSAI chat stream returned empty content');
    }
    return text;
  }

  const json = await response.json();
  const text = extractMessageContent(json);
  if (!text) {
    throw new Error('GRSAI chat returned empty content');
  }
  return text.trim();
};
