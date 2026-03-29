import { backendRequest } from './backendClient';

export type BackendProviderConfig = {
  id: string;
  name?: string;
  baseUrl?: string;
  apiType?: string;
  enabled?: boolean;
  hasApiKey?: boolean;
};

export type BackendProviderConfigResponse = {
  success?: boolean;
  providers?: BackendProviderConfig[];
  message?: string;
};

export const getBackendProviderConfig = () =>
  backendRequest<BackendProviderConfigResponse>('/providers/config', {
    method: 'GET',
  });

export const getBackendProviderStatus = () =>
  backendRequest<BackendProviderConfigResponse>('/providers/status', {
    method: 'GET',
  });

export const saveBackendProviderConfig = (payload: {
  id: string;
  name?: string;
  baseUrl?: string;
  apiType?: string;
  apiKey?: string;
  enabled?: boolean;
}) =>
  backendRequest<BackendProviderConfigResponse>('/providers/config', {
    method: 'POST',
    body: payload,
  });
