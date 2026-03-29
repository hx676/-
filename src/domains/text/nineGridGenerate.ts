import type { NineGridBeat, NineGridPlan } from '../types/nodeTypes';
import { parseNineGridDocument } from './nineGridSplitter';

type ResolvedPlan = {
  plan: NineGridPlan | null;
  error: string | null;
};

const parsePlanHeader = (text: string) => {
  const titleMatch = text.match(/第\s*(\d+)\s*张九宫格\s*[·•\-]\s*(.+)/);
  const episodeIdMatch = text.match(/剧集ID[:：]\s*([^\n]+)/);
  const descriptionMatch = text.match(/剧情描述[:：]\s*([\s\S]*?)(?:\n\s*场景[:：]|\n\s*九宫格分镜[:：]|$)/);
  const scenesMatch = text.match(/场景[:：]\s*([^\n]+)/);
  const beatMatches = [...text.matchAll(/格\s*(\d+)\s*[:：]\s*([^\n]+)/g)];

  const beats: NineGridBeat[] = beatMatches.map((match, index) => {
    const slotNumber = Number(match[1]) || index + 1;
    const content = (match[2] || '').trim();
    return {
      slotNumber,
      title: '',
      content,
      text: `格${slotNumber}：${content}`,
    };
  });

  if (!titleMatch || beats.length === 0) {
    return null;
  }

  const gridIndex = Number(titleMatch[1]) || 1;
  const title = (titleMatch[2] || '').trim();
  const episodeId = (episodeIdMatch?.[1] || `ep${String(gridIndex).padStart(2, '0')}`).trim();
  const description = (descriptionMatch?.[1] || '').trim();
  const scenes = (scenesMatch?.[1] || '')
    .split(/[、,，]/)
    .map((item) => item.trim())
    .filter(Boolean);

  const plan: NineGridPlan = {
    gridIndex,
    episodeId,
    title,
    description,
    scenes,
    beats,
    text: text.trim(),
  };

  return plan;
};

export const resolveNineGridPlan = (
  text: string,
  selectedGridIndex = 0,
): ResolvedPlan => {
  const parsed = parseNineGridDocument(text);
  if (parsed.plans.length > 0) {
    const plan = parsed.plans[Math.min(Math.max(selectedGridIndex, 0), parsed.plans.length - 1)] || null;
    return { plan, error: parsed.error };
  }

  const fallbackPlan = parsePlanHeader(text.trim());
  if (fallbackPlan) {
    return { plan: fallbackPlan, error: null };
  }

  return {
    plan: null,
    error: parsed.error || '未能从输入内容中解析九宫格结构',
  };
};

export const DEFAULT_NINE_GRID_GENERATE_TEMPLATE = [
  '你要把下面的九宫格分镜描述转换成一张可直接用于AI生图的高质量影视概念画面提示词。',
  '要求：',
  '1. 只表现当前这一格，不要把其他格的内容混进来。',
  '2. 强调电影感、构图、镜头、光影、角色一致性和场景一致性。',
  '3. 输出为一段完整中文生图提示词，不要解释，不要分点，不要JSON。',
  '4. 保留分镜里的关键人物、动作、场景、道具和情绪变化。',
  '5. 画面风格偏写实电影概念图，细节丰富，适合高质量生图。',
  '',
  '本集标题：{{title}}',
  '剧情概要：{{description}}',
  '场景：{{scenes}}',
  '当前分镜：{{beat}}',
].join('\n');

export const buildNineGridBeatPrompt = (
  template: string,
  plan: NineGridPlan,
  beat: NineGridBeat,
) => {
  const scenes = plan.scenes.join('、');
  return template
    .replace(/\{\{title\}\}/g, plan.title || '')
    .replace(/\{\{description\}\}/g, plan.description || '')
    .replace(/\{\{scenes\}\}/g, scenes)
    .replace(/\{\{beat\}\}/g, beat.text || beat.content || '')
    .trim();
};
