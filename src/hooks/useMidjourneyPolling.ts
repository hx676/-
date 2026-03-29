type UpdatePreviewFromTask = (
  taskId: string,
  url: string,
  contentType?: string,
  sourceNodeId?: string | null,
  mjImages?: string[] | null,
) => void;

type PollingCallbacks = {
  setHistory: (updater: (prev: any[]) => any[]) => void;
  setNodes: (updater: (prev: any[]) => any[]) => void;
  updatePreviewFromTask: UpdatePreviewFromTask;
  splitMidjourneyImage: (imageUrl: string, ratio?: string) => Promise<unknown[]>;
};

type UseMidjourneyPollingParams = {
  getPollingCallbacks: () => PollingCallbacks;
};

export const useMidjourneyPolling = ({ getPollingCallbacks }: UseMidjourneyPollingParams) => {
  const pollMidjourneyJob = (
    jobId: string,
    taskId: string,
    baseUrl: string,
    apiKey: string,
    mjMode = 'fast',
    w: number,
    h: number,
    attempt = 0,
  ) => {
    void jobId;
    void baseUrl;
    void apiKey;
    void mjMode;
    void w;
    void h;
    void attempt;
    return getPollingCallbacks();
  };

  return { pollMidjourneyJob };
};
