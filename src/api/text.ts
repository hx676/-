import { backendRequest } from './backendClient';

export type TextCompletionMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type TextCompletionPayload = {
  modelId?: string;
  messages: TextCompletionMessage[];
  mode?: string;
};

export type TextCompletionResponse = {
  text?: string;
  content?: string;
  message?: string;
  result?: string;
};

export const requestBackendTextCompletion = (payload: TextCompletionPayload) =>
  backendRequest<TextCompletionResponse>('/text/complete', {
    method: 'POST',
    body: payload,
  });
