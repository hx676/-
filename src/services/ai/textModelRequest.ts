import type { ApiConfig } from '../../stores/apiConfigStore';
import { requestBackendTextCompletion } from '../../api/text';

export type TextChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

const extractTextResponse = (data: any): string => {
  if (typeof data?.choices?.[0]?.message?.content === 'string')
    return data.choices[0].message.content;
  if (typeof data?.content === 'string') return data.content;
  if (typeof data?.text === 'string') return data.text;
  if (typeof data?.message === 'string') return data.message;
  if (typeof data?.message?.content === 'string') return data.message.content;
  if (typeof data?.result === 'string') return data.result;
  if (typeof data?.result?.content === 'string') return data.result.content;
  return '';
};

export const requestTextModel = async ({
  config,
  selectedModelId,
  messages,
}: {
  config?: ApiConfig | null;
  selectedModelId?: string;
  messages: TextChatMessage[];
}) => {
  const model = String(config?.modelName || config?.id || selectedModelId || '').trim();
  const data = await requestBackendTextCompletion({
    modelId: model,
    messages,
  });
  const text = extractTextResponse(data).trim();
  if (!text) {
    throw new Error('模型没有返回有效文本');
  }
  return text;
};
