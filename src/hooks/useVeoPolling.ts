type UpdatePreviewFromTask = (
  taskId: string,
  url: string,
  contentType?: string,
  sourceNodeId?: string | null,
  mjImages?: string[] | null,
) => void;

type UpdateShot = (nodeId: string, shotId: string, updates: Record<string, unknown>) => void;

type GetVideoMetadata = (url: string) => Promise<{ duration: number; w: number; h: number }>;

type PollingCallbacks = {
  setHistory: (updater: (prev: any[]) => any[]) => void;
  setNodes: (updater: (prev: any[]) => any[]) => void;
  updatePreviewFromTask: UpdatePreviewFromTask;
  updateShot: UpdateShot;
  getVideoMetadata: GetVideoMetadata;
  getStoryboardTask: (id: string) => { nodeId: string; shotId: string } | undefined;
  clearStoryboardTask: (id: string) => void;
};

type UseVeoPollingParams = {
  getPollingCallbacks: () => PollingCallbacks;
};

export const useVeoPolling = ({ getPollingCallbacks }: UseVeoPollingParams) => {
  const pollVeoJob = (
    jobId: string,
    taskId: string,
    baseUrl: string,
    apiKey: string,
    w: number,
    h: number,
    attempt = 0,
  ) => {
    void jobId;
    void taskId;
    void baseUrl;
    void apiKey;
    void w;
    void h;
    void attempt;
    return getPollingCallbacks();
  };

  return { pollVeoJob };
};
