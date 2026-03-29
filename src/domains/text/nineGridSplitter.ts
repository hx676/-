import type { NineGridBeat, NineGridPlan } from '../types/nodeTypes';

type ParsedNineGridDocument = {
  totalNineGrids: number | null;
  plans: NineGridPlan[];
  reasoning: string;
  error: string | null;
};

const normalizeText = (text: string) =>
  text
    .replace(/^\s*```(?:json)?/i, '')
    .replace(/```\s*$/i, '')
    .trim();

const asString = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const asStringArray = (value: unknown) =>
  Array.isArray(value) ? value.map((item) => asString(item)).filter(Boolean) : [];

const formatBeatText = (beat: Omit<NineGridBeat, 'text'>) => {
  const titlePart = beat.title ? `${beat.title} - ` : '';
  return `格${beat.slotNumber}：${titlePart}${beat.content}`.trim();
};

const formatPlanText = (plan: Omit<NineGridPlan, 'text'>) => {
  const lines: string[] = [
    `第${plan.gridIndex}张九宫格 · ${plan.title}`,
    '',
    `剧集ID：${plan.episodeId || `ep${String(plan.gridIndex).padStart(2, '0')}`}`,
  ];

  if (plan.description) {
    lines.push('', '剧情描述：', plan.description);
  }

  if (plan.scenes.length > 0) {
    lines.push('', `场景：${plan.scenes.join('、')}`);
  }

  if (plan.beats.length > 0) {
    lines.push('', '九宫格分镜：');
    plan.beats.forEach((beat) => {
      lines.push(beat.text);
    });
  }

  return lines.join('\n').trim();
};

const parseBeat = (rawBeat: string, index: number): NineGridBeat => {
  const normalized = rawBeat.replace(/\r\n/g, '\n').trim();
  const match = normalized.match(/^格\s*(\d+)\s*[：:]\s*(.*)$/);
  const slotNumber = match ? Number(match[1]) : index + 1;
  const remainder = match ? match[2].trim() : normalized;
  const titleSplit = remainder.match(/^(.+?)\s*(?:[-—–]\s*)(.+)$/);
  const title = titleSplit ? titleSplit[1].trim() : '';
  const content = titleSplit ? titleSplit[2].trim() : remainder;
  const beat = { slotNumber, title, content };

  return {
    ...beat,
    text: formatBeatText(beat),
  };
};

export const parseNineGridDocument = (text: string): ParsedNineGridDocument => {
  const normalized = normalizeText(text);
  if (!normalized) {
    return { totalNineGrids: null, plans: [], reasoning: '', error: null };
  }

  try {
    const parsed = JSON.parse(normalized) as Record<string, unknown>;
    const rawPlans = Array.isArray(parsed.plan) ? parsed.plan : [];
    const plans = rawPlans
      .map((entry, index) => {
        if (!entry || typeof entry !== 'object') return null;
        const record = entry as Record<string, unknown>;
        const beats = Array.isArray(record.beats)
          ? record.beats
              .map((beat, beatIndex) => parseBeat(asString(beat), beatIndex))
              .filter((beat) => beat.content)
          : [];

        const plan = {
          gridIndex:
            typeof record.gridIndex === 'number' ? record.gridIndex : index + 1,
          episodeId: asString(record.episodeId),
          title: asString(record.title),
          description: asString(record.description),
          scenes: asStringArray(record.scenes),
          beats,
        };

        return {
          ...plan,
          text: formatPlanText(plan),
        } satisfies NineGridPlan;
      })
      .filter(Boolean) as NineGridPlan[];

    return {
      totalNineGrids:
        typeof parsed.totalNineGrids === 'number' ? parsed.totalNineGrids : null,
      plans,
      reasoning: asString(parsed.reasoning),
      error: null,
    };
  } catch (error) {
    return {
      totalNineGrids: null,
      plans: [],
      reasoning: '',
      error: error instanceof Error ? error.message : 'Invalid JSON',
    };
  }
};
