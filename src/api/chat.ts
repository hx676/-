import { backendRequest } from './backendClient';
import type { ChatFile } from '../stores/chatStore';

export type BackendChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type SendChatPayload = {
  sessionId: string;
  modelId: string;
  messages: BackendChatMessage[];
  attachments?: ChatFile[];
};

export type SendChatResponse = {
  message?: {
    id?: string;
    role?: string;
    content?: string;
    timestamp?: number;
    modelId?: string;
  };
  content?: string;
};

export const sendBackendChatMessage = (payload: SendChatPayload) =>
  backendRequest<SendChatResponse>('/chat/messages', {
    method: 'POST',
    body: payload,
  });

export const testBackendProviderConnection = (modelId: string) =>
  backendRequest<{ status?: string; message?: string }>('/providers/test', {
    method: 'POST',
    body: { modelId },
  });
