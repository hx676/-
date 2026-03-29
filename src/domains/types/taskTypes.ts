export type GenerationTask = {
  id: string;
  type: string;
  status: 'pending' | 'generating' | 'completed' | 'failed' | string;
  progress?: number;
  remoteTaskId?: string;
  errorMsg?: string;
  sourceNodeId?: string;
};
