export const RATIOS = ['Auto', '1:1', '16:9', '9:16', '4:3', '3:4', '21:9', '3:2', '2:3', '1:4', '1:8', '4:1', '8:1'] as const;
export const GROK_VIDEO_RATIOS = ['3:2', '2:3', '1:1'] as const;
export const VIDEO_RES_OPTIONS = ['1080P', '720P'] as const;
export const RESOLUTIONS = ['Auto', '1K', '2K', '4K'] as const;

export type RatioOption = (typeof RATIOS)[number];
export type GrokRatioOption = (typeof GROK_VIDEO_RATIOS)[number];
export type VideoResOption = (typeof VIDEO_RES_OPTIONS)[number];
export type ResolutionOption = (typeof RESOLUTIONS)[number];

export type MJVersion = { label: string; value: string };

export const MJ_VERSIONS: MJVersion[] = [
  { label: 'MJ V7', value: '--v 7' },
  { label: 'MJ V6.1', value: '--v 6.1' },
  { label: 'MJ V6', value: '--v 6' },
  { label: 'MJ V5.2', value: '--v 5.2' },
  { label: 'MJ V5.1', value: '--v 5.1' },
  { label: 'Niji V6', value: '--niji 6' },
  { label: 'Niji V5', value: '--niji 5' },
  { label: 'Niji V4', value: '--niji 4' },
];

export const getRatiosForModel = (modelId?: string | null): readonly string[] => {
  if (!modelId) return RATIOS;
  if (modelId.includes('grok')) return GROK_VIDEO_RATIOS;
  return RATIOS;
};

export const getResolutionsForModel = (modelId?: string | null): readonly string[] => {
  if (!modelId) return RESOLUTIONS;
  if (modelId.includes('jimeng-4.5')) return ['2K', '4K'];
  return RESOLUTIONS;
};

export const calculateResolution = (ratio: string, baseResolution: string) => {
  let baseW = 1024;
  let baseH = 1024;
  let maxSide = 1024;

  if (baseResolution === '1080P') {
    baseW = 1920;
    baseH = 1080;
    maxSide = 1920;
  } else if (baseResolution === '720P') {
    baseW = 1280;
    baseH = 720;
    maxSide = 1280;
  } else if (baseResolution === '2K') {
    baseW = 2048;
    baseH = 2048;
    maxSide = 2048;
  } else if (baseResolution === '4K') {
    baseW = 3840;
    baseH = 2160;
    maxSide = 4096;
  }

  if (ratio === 'Auto') {
    return { str: `${baseW}x${baseH}`, w: baseW, h: baseH };
  }

  const [rW, rH] = ratio.split(':').map(Number);
  if (!rW || !rH) return { str: '1024x1024', w: 1024, h: 1024 };

  let targetArea = baseW * baseH;
  if (baseResolution === 'Auto' || baseResolution === '1K') {
    targetArea = 1024 * 1024;
  } else if (baseResolution === '1080P') {
    targetArea = 1920 * 1080;
  } else if (baseResolution === '2K') {
    targetArea = 2048 * 2048;
  } else if (baseResolution === '4K') {
    // 采用与 Google AI Studio 完全对标的 16.5MP 级别真正大模型 4K 标准
    targetArea = 3840 * 2160;
  }

  let targetW = Math.sqrt(targetArea * (rW / rH));
  let targetH = targetW * (rH / rW);

  const round16 = (v: number) => Math.max(16, Math.round(v / 16) * 16);

  // Round to nearest multiple of 16
  targetW = round16(targetW);
  targetH = round16(targetH);

  // Clamp extreme aspect-ratio outputs to a reasonable max side for the selected tier.
  const currentMaxSide = Math.max(targetW, targetH);
  if (maxSide > 0 && currentMaxSide > maxSide) {
    const scale = maxSide / currentMaxSide;
    targetW = round16(targetW * scale);
    targetH = round16(targetH * scale);
  }

  return { str: `${targetW}x${targetH}`, w: targetW, h: targetH };
};

export const getModelParams = (modelId: string, ratio: string, resolution: string) => {
  const { str, w, h } = calculateResolution(ratio, resolution);
  if (modelId.includes('minimax')) {
    return { sizeStr: resolution === '4K' ? '1080p' : '720p', w, h };
  }
  if (modelId.includes('jimeng') || modelId.includes('veo')) {
    return { sizeStr: ratio, w, h };
  }
  if (modelId.includes('grok')) {
    return { sizeStr: ratio, w, h };
  }
  return { sizeStr: str, w, h };
};
