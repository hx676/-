type UpdatePreviewFromTask = (
  taskId: string,
  url: string,
  contentType?: string,
  sourceNodeId?: string | null,
  mjImages?: string[] | null,
) => void;

type UpdateShot = (nodeId: string, shotId: string, updates: Record<string, unknown>) => void;

type PollingCallbacks = {
  setHistory: (updater: (prev: any[]) => any[]) => void;
  setNodes: (updater: (prev: any[]) => any[]) => void;
  updatePreviewFromTask: UpdatePreviewFromTask;
  updateShot: UpdateShot;
  getHistoryItem: (id: string) => any;
  getStoryboardTask: (id: string) => { nodeId: string; shotId: string } | undefined;
  clearStoryboardTask: (id: string) => void;
};

type UseSoraPollingParams = {
  getPollingCallbacks: () => PollingCallbacks;
};

export const useSoraPolling = ({ getPollingCallbacks }: UseSoraPollingParams) => {
  const pollSoraJob = (
    jobId: string,
    taskId: string,
    baseUrl: string,
    apiKey: string,
    w: number,
    h: number,
    modelId = '',
    attempt = 0,
  ) => {
    void jobId;
    void taskId;
    void baseUrl;
    void apiKey;
    void w;
    void h;
    void modelId;
    void attempt;
    return getPollingCallbacks();
  };

  return { pollSoraJob };
};
