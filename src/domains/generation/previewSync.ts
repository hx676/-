type StoryboardTask = { nodeId: string; shotId: string };

type PreviewSyncDeps = {
  updatePreviewFromTask?: (
    taskId: string,
    url: string,
    contentType?: string,
    sourceNodeId?: string,
    mjImages?: string[] | null,
  ) => void;
  updateShot?: (nodeId: string, shotId: string, updates: Record<string, unknown>) => void;
  storyboardTaskMapRef?: { current?: Map<string, StoryboardTask> };
};

type PreviewPayload = {
  taskId: string;
  url: string;
  contentType?: string;
  sourceNodeId?: string;
  mjImages?: string[] | null;
};

type StoryboardPayload = {
  taskId: string;
  url?: string;
  kind?: string;
};

export const createPreviewSync = ({
  updatePreviewFromTask,
  updateShot,
  storyboardTaskMapRef,
}: PreviewSyncDeps) => {
  const applyPreview = ({
    taskId,
    url,
    contentType = 'image',
    sourceNodeId,
    mjImages = null,
  }: PreviewPayload) => {
    if (!updatePreviewFromTask) return;
    updatePreviewFromTask(taskId, url, contentType, sourceNodeId, mjImages);
  };

  const applyStoryboardResult = ({ taskId, url, kind = 'video' }: StoryboardPayload) => {
    if (!storyboardTaskMapRef || !updateShot || !url) return false;
    const storyboardTask = storyboardTaskMapRef.current?.get(taskId);
    if (!storyboardTask) return false;
    updateShot(storyboardTask.nodeId, storyboardTask.shotId, {
      ...(kind === 'video' ? { video_url: url } : { image_url: url }),
      status: 'done',
    });
    storyboardTaskMapRef.current.delete(taskId);
    return true;
  };

  const markStoryboardFailed = ({ taskId }: { taskId: string }) => {
    if (!storyboardTaskMapRef || !updateShot) return false;
    const storyboardTask = storyboardTaskMapRef.current?.get(taskId);
    if (!storyboardTask) return false;
    updateShot(storyboardTask.nodeId, storyboardTask.shotId, { status: 'draft' });
    storyboardTaskMapRef.current.delete(taskId);
    return true;
  };

  return {
    applyPreview,
    applyStoryboardResult,
    markStoryboardFailed,
  };
};
