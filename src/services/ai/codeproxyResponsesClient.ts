import { requestBackendTextCompletion } from '../../api/text';

export type CodeProxyResponsesRequest = {
  model: string;
  instructions?: string;
  input: string;
};

export const requestCodeproxyResponse = async (payload: CodeProxyResponsesRequest) => {
  const text = await requestBackendTextCompletion({
    modelId: payload.model,
    messages: [
      ...(payload.instructions ? [{ role: 'system' as const, content: payload.instructions }] : []),
      { role: 'user' as const, content: payload.input },
    ],
    mode: 'codeproxy-responses',
  }).then(
    (response) => response.text || response.content || response.message || response.result || '',
  );
  if (!text) {
    throw new Error('CodeProxy returned empty content');
  }

  return text;
};
