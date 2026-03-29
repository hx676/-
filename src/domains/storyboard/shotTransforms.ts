import type { StoryboardShot } from '../types/storyboardTypes';

const CAMERA_KEYWORDS = ['推', '拉', '摇', '移', '跟', '升', '降', 'Dolly', 'Pan', 'Tilt', 'Zoom'];

type AnalysisKeyframe = {
  type?: string;
  description?: string;
  mj_prompt?: string;
  jimeng_prompt?: string;
};

type AnalysisResult = {
  time_range?: string;
  keyframes?: AnalysisKeyframe[];
  global_tags?: {
    style?: string[];
    camera?: string[];
    [key: string]: string[] | undefined;
  };
};

type BuildShotOptions = {
  includeGlobalCameraTag?: boolean;
  preferGlobalCamera?: boolean;
};

const extractCameraTags = (description: string | undefined) => {
  if (!description) return [];
  return CAMERA_KEYWORDS.filter((keyword) => description.includes(keyword));
};

const findCameraTag = (tags: string[]) => {
  if (!tags || tags.length === 0) return '';
  return tags.find((tag) => CAMERA_KEYWORDS.some((keyword) => tag.includes(keyword))) || '';
};

const pickKeyframe = (result: AnalysisResult) => {
  return (
    result?.keyframes?.find((frame) => frame.type === 'current') || result?.keyframes?.[0] || null
  );
};

export const buildShotsFromAnalysis = (
  analysisResults: AnalysisResult[],
  options: BuildShotOptions = {},
): StoryboardShot[] => {
  const { includeGlobalCameraTag = false, preferGlobalCamera = false } = options;
  if (!Array.isArray(analysisResults) || analysisResults.length === 0) return [];

  const baseId = Date.now();
  return analysisResults.map((result, idx) => {
    const keyframe = pickKeyframe(result);
    const mjPrompt = keyframe?.mj_prompt || '';
    const jimengPrompt = keyframe?.jimeng_prompt || '';
    const description = keyframe?.description || result?.keyframes?.[0]?.description || '';

    const tags: string[] = [];
    if (result?.global_tags?.style?.[0]) tags.push(result.global_tags.style[0]);
    if (includeGlobalCameraTag && result?.global_tags?.camera?.[0])
      tags.push(result.global_tags.camera[0]);
    const cameraTags = extractCameraTags(keyframe?.description);
    if (cameraTags.length) tags.push(...cameraTags);

    const cameraFromTags = findCameraTag(tags);
    const camera = preferGlobalCamera
      ? result?.global_tags?.camera?.[0] || cameraFromTags || ''
      : cameraFromTags || '';

    return {
      id: `shot-${baseId}-${idx}`,
      scene_index: idx + 1,
      time_range: result?.time_range || '',
      image_url: '',
      description: description,
      prompt: mjPrompt || jimengPrompt,
      camera,
      tags,
      status: 'draft',
    } as StoryboardShot;
  });
};
