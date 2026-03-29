export type StoryboardShot = {
  id: string;
  scene_index?: number;
  time_range?: string;
  image_url?: string;
  video_url?: string;
  status?: 'draft' | 'generating' | 'done' | string;
  prompt?: string;
  description?: string;
  camera?: string;
  tags?: string[];
  model?: string;
  ratio?: string;
  duration?: string | number;
};
