import { backendRequest } from './backendClient';

export type ProjectApiPayload = {
  projectName?: string;
  workflowName?: string;
  nodes?: unknown[];
  connections?: unknown[];
  history?: unknown[];
  chatSessions?: unknown[];
  characterLibrary?: unknown[];
  view?: unknown;
  timestamp?: string;
  version?: string;
  type?: string;
};

export type ProjectApiResponse = {
  success?: boolean;
  url?: string;
  fileName?: string;
  project?: Record<string, unknown>;
  message?: string;
};

export const exportProjectViaBackend = (payload: ProjectApiPayload) =>
  backendRequest<ProjectApiResponse>('/projects/export', {
    method: 'POST',
    body: payload,
  });

export const importProjectViaBackend = (payload: {
  content: string;
  mode: 'project' | 'workflow';
}) =>
  backendRequest<ProjectApiResponse>('/projects/import', {
    method: 'POST',
    body: payload,
  });
