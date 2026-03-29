import { requestBackendTextCompletion } from './text';

type ExtractionMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export const runExtractionChat = async (modelId: string, messages: ExtractionMessage[]) => {
  const response = await requestBackendTextCompletion({
    modelId,
    messages,
    mode: 'extraction',
  });
  return response.text || response.content || response.message || response.result || '';
};
