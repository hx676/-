import { backendRequest } from './backendClient';

type Role = 'system' | 'user' | 'assistant';

type AnalysisMessage = {
  role: Role;
  content: unknown;
};

type AnalysisResponse = {
  content?: string;
  text?: string;
  message?: string;
  result?: string;
};

const extractResponseText = (payload: AnalysisResponse) =>
  payload.content || payload.text || payload.message || payload.result || '';

export const requestPromptFilter = async (payload: {
  mode: 'character' | 'scene';
  modelId?: string;
  prompt: string;
}) => {
  const response = await backendRequest<AnalysisResponse>('/analysis/prompt-filter', {
    method: 'POST',
    body: payload,
  });
  return extractResponseText(response);
};

export const requestMediaAnalysis = async (payload: {
  modelId?: string;
  messages: AnalysisMessage[];
  mode: 'storyboard' | 'voiceover';
}) => {
  const response = await backendRequest<AnalysisResponse>('/analysis/media', {
    method: 'POST',
    body: payload,
  });
  return extractResponseText(response);
};
