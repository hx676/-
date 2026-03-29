type SoraSize = { sizeStr: string; w: number; h: number; aspect: '16:9' | '9:16' };

export const getSora2CompliantSize = (
  ratio: string,
  w: number,
  h: number,
  enableHD = false,
): SoraSize => {
  const toAspectValue = (r: string): number | null => {
    if (!r || typeof r !== 'string') return null;
    const [a, b] = r.split(':').map(Number);
    if (!a || !b) return null;
    return a / b;
  };
  const aspect =
    ratio === '16:9' || ratio === '9:16'
      ? ratio
      : (() => {
        const rv = toAspectValue(ratio);
        const fallback = w && h ? w / h : rv || 16 / 9;
        const d169 = Math.abs(fallback - 16 / 9);
        const d916 = Math.abs(fallback - 9 / 16);
        return d916 < d169 ? '9:16' : '16:9';
      })();

  const portrait = aspect === '9:16';

  if (enableHD) {
    return portrait
      ? { sizeStr: '1080x1920', w: 1080, h: 1920, aspect }
      : { sizeStr: '1920x1080', w: 1920, h: 1080, aspect };
  }
  return portrait
    ? { sizeStr: '720x1280', w: 720, h: 1280, aspect }
    : { sizeStr: '1280x720', w: 1280, h: 720, aspect };
};

type SoraConfig = { modelName?: string;[key: string]: unknown };
type SoraOptions = { isHD?: boolean;[key: string]: unknown };
type SoraNode = { settings?: { isHD?: boolean } };

type SoraParams = {
  baseUrl: string;
  config?: SoraConfig;
  modelId: string;
  prompt?: string;
  ratio: string;
  w: number;
  h: number;
  duration: string;
  sourceImage?: string;
  options?: SoraOptions;
  node?: SoraNode;
  getBlobFromUrl: (url: string) => Promise<Blob>;
  normalizeImageBlobToSize: (
    blob: Blob,
    targetW: number,
    targetH: number,
    mime?: string,
  ) => Promise<Blob>;
};

export const buildSoraVideoRequest = async ({
  baseUrl,
  config,
  modelId,
  prompt,
  ratio,
  w,
  h,
  duration,
  sourceImage,
  options,
  node,
  getBlobFromUrl,
  normalizeImageBlobToSize,
}: SoraParams): Promise<{
  endpoint: string;
  body: FormData | string;
  sizeStr: string;
  w: number;
  h: number;
}> => {
  const endpoint = `${baseUrl}/v1/video/generations`;

  const finalPrompt = String(prompt || '').replace(/@\{([^}]+)\}/g, (match, username) => {
    return `@${username}`;
  });
  console.log('[Sora 2] Sending prompt with character references:', finalPrompt);

  const enableSoraHD = modelId === 'sora-2' && (options?.isHD || node?.settings?.isHD);
  const soraParams = getSora2CompliantSize(ratio, w, h, enableSoraHD);
  const sizeStr = soraParams.sizeStr;
  const durationValueRaw = String(duration || '').trim();
  const durationSeconds =
    (() => {
      const direct = parseInt(durationValueRaw, 10);
      if (!Number.isNaN(direct) && direct > 0) return direct;
      const match = durationValueRaw.match(/\d+/);
      if (match) {
        const extracted = parseInt(match[0], 10);
        if (!Number.isNaN(extracted) && extracted > 0) return extracted;
      }
      return 0;
    })() || 0;

  // Some gateways expect JSON for text-to-video and will reject multipart
  // (e.g. duration must be int, not "10s" string). Use JSON when no image input exists.
  if (!sourceImage) {
    const payload: Record<string, unknown> = {
      model: config?.modelName || 'sora-2',
      prompt: finalPrompt,
      duration: durationSeconds || undefined,
      size: sizeStr,
      resolution: sizeStr,
      ratio: soraParams.aspect,
      aspect_ratio: soraParams.aspect,
      width: soraParams.w,
      height: soraParams.h,
      quality: enableSoraHD ? 'hd' : undefined,
    };
    Object.keys(payload).forEach((key) => {
      if (payload[key] === undefined) delete payload[key];
    });
    return {
      endpoint,
      body: JSON.stringify(payload),
      sizeStr,
      w: soraParams.w,
      h: soraParams.h,
    };
  }

  // 有参考图片时也使用 JSON（Go 后端不支持 multipart/form-data）
  // 将图片转为 base64 data URL 嵌入 JSON body
  const normalizedSoraSrc = (() => {
    const s = String(sourceImage || '').trim();
    if (!s) return s;
    if (
      s.startsWith('data:') ||
      s.startsWith('blob:') ||
      s.startsWith('http://') ||
      s.startsWith('https://')
    )
      return s;
    if (s.length > 100 && !s.includes('://'))
      return `data:image/png;base64,${s.replace(/\s/g, '')}`;
    return s;
  })();
  const soraRawBlob = await getBlobFromUrl(normalizedSoraSrc);
  const soraFixedBlob = await normalizeImageBlobToSize(
    soraRawBlob,
    soraParams.w,
    soraParams.h,
    'image/png',
  );

  // 将 Blob 转为 base64 data URL
  const imageBase64: string = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(soraFixedBlob);
  });

  const payload: Record<string, unknown> = {
    model: config?.modelName || 'sora-2',
    prompt: finalPrompt,
    duration: durationSeconds || undefined,
    size: sizeStr,
    resolution: sizeStr,
    ratio: soraParams.aspect,
    aspect_ratio: soraParams.aspect,
    width: soraParams.w,
    height: soraParams.h,
    quality: enableSoraHD ? 'hd' : undefined,
    // Compat: different gateways may look for different field names.
    input_reference: imageBase64,
    input_image: imageBase64,
    image: imageBase64,
    images: [imageBase64],
  };
  Object.keys(payload).forEach((key) => {
    if (payload[key] === undefined) delete payload[key];
  });

  return {
    endpoint,
    body: JSON.stringify(payload),
    sizeStr,
    w: soraParams.w,
    h: soraParams.h,
  };
};
