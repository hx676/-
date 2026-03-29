import { backendRequest } from './backendClient';

export type CreateTaskPayload = {
  type: 'image' | 'video';
  modelId: string;
  prompt: string;
  ratio?: string;
  resolution?: string;
  duration?: number;
  width?: number;
  height?: number;
  size?: string;
  sourceImages?: string[];
  sourceImage?: string;
  sourceNodeId?: string | null;
  options?: Record<string, unknown>;
  maskDataUrl?: string | null;
  customParams?: Record<string, unknown>;
};

export type CreateTaskResponse = {
  taskId?: string;
  remoteTaskId?: string;
  status?: string;
  url?: string;
  urls?: string[];
  outputUrls?: string[];
  width?: number;
  height?: number;
  error?: string;
  message?: string;
};

export const createBackendTask = (payload: CreateTaskPayload) =>
  backendRequest<CreateTaskResponse>(`/tasks/${payload.type}`, {
    method: 'POST',
    body: payload,
  });

export const getBackendTask = (taskId: string) =>
  backendRequest<CreateTaskResponse>(`/tasks/${taskId}`, {
    method: 'GET',
  });
