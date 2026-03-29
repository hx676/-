type TaskResponseLike = {
  status?: string;
  progress?: number | string;
  url?: string;
  urls?: string[];
  outputUrls?: string[];
  width?: number;
  height?: number;
  error?: string;
  message?: string;
};

export const normalizeTaskStatus = (response: TaskResponseLike) => {
  const raw = String(response.status || '').toLowerCase();
  if (['succeeded', 'success', 'completed', 'done', 'finished', 'ok'].includes(raw)) {
    return 'completed';
  }
  if (['failed', 'failure', 'error'].includes(raw)) {
    return 'failed';
  }
  if (['cancelled', 'canceled'].includes(raw)) {
    return 'cancelled';
  }
  if (['queued', 'pending', 'not_start'].includes(raw)) {
    return 'queued';
  }
  if (['running', 'processing', 'generating', 'in_progress'].includes(raw)) {
    return 'running';
  }
  return raw || 'running';
};

export const extractTaskOutputUrls = (response: TaskResponseLike) => {
  const urls = response.outputUrls || response.urls || (response.url ? [response.url] : []);
  return urls.filter((item): item is string => typeof item === 'string' && item.length > 0);
};

export const extractTaskProgress = (response: TaskResponseLike, attempt: number) => {
  const value = response.progress;
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.min(100, value));
  }
  if (typeof value === 'string') {
    const parsed = parseInt(value.replace('%', ''), 10);
    if (Number.isFinite(parsed)) {
      return Math.max(0, Math.min(100, parsed));
    }
  }
  return Math.min(95, 10 + attempt * 2);
};

export const buildTaskErrorMessage = (response: TaskResponseLike, fallback: string) => {
  return response.error || response.message || fallback;
};

export const isTerminalTaskStatus = (status: string) => {
  return status === 'completed' || status === 'failed' || status === 'cancelled';
};
