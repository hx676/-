import { useEffect, useMemo, useRef } from 'react';
import { Boxes, ImagePlus, Play } from 'lucide-react';
import type {
  GraphConnection,
  GraphNode,
  GraphNodeByType,
} from '../../../../domains/types/graphTypes';
import type { HistoryItem } from '../../../../domains/types/historyTypes';
import type { NineGridGenerateSettings } from '../../../types';
import type { ApiConfig } from '../../../../stores/apiConfigStore';
import { formatApiConfigLabel } from '../../../../utils/apiConfigLabel';
import { resolveNineGridPlan } from '../../../../domains/text/nineGridGenerate';
import {
  createGrsaiImageJob,
  extractGrsaiRequestId,
  extractGrsaiUrls,
  pollGrsaiImageJob,
} from '../../../../services/ai/grsaiClient';

type NodeAction = (...args: unknown[]) => void;
type AsyncNodeAction = (...args: unknown[]) => Promise<unknown> | unknown;
type ImageSettingsLike = {
  imageUrl?: string;
  imageUrls?: string[];
  selectedImageIndex?: number | null;
};

type NineGridGenerateNodeProps = {
  node: GraphNodeByType<'nine-grid-generate'>;
  theme: string;
  apiConfigs: ApiConfig[];
  history: HistoryItem[];
  updateNodeSettings: (nodeId: string, updates: Partial<NineGridGenerateSettings>) => void;
  getConnectedTextNodes: (nodeId: string) => string[];
  getInputConnections?: (nodeId: string, inputType?: string) => GraphConnection[];
  getConnectedSourceNodeByType?: (nodeId: string, types: string | string[]) => GraphNode | null;
  getNodeById?: (nodeId: string) => GraphNode | null;
  startGeneration: AsyncNodeAction;
  addNode: NodeAction;
  setLightboxItem: NodeAction;
  setLightboxOpen: (value: boolean) => void;
};

type GenerationTaskState = {
  id: string;
  status: string;
  url: string;
  errorMsg: string;
};

type ReferenceMapShot = {
  slotNumber: number;
  title?: string;
  content?: string;
  text?: string;
  referenceImageUrls?: string[];
  references?: {
    characters?: Array<{ key?: string; name?: string; imageUrl?: string }>;
    scenes?: Array<{ key?: string; name?: string; imageUrl?: string }>;
    props?: Array<{ key?: string; name?: string; imageUrl?: string }>;
  };
};

type ReferenceMapPayload = {
  gridIndex?: number;
  episodeId?: string;
  title?: string;
  description?: string;
  scenes?: string[];
  shots?: ReferenceMapShot[];
};

const getTaskState = (history: HistoryItem[], taskId?: string): GenerationTaskState | null => {
  if (!taskId) return null;
  const item = history.find((entry) => entry.id === taskId);
  if (!item) return null;
  return {
    id: item.id,
    status: item.status || 'pending',
    url:
      item.url ||
      item.resultUrl ||
      item.urls?.[0] ||
      item.resultUrls?.[0] ||
      item.mjImages?.[0] ||
      '',
    errorMsg: item.errorMsg || '',
  };
};

const extractImagesFromNode = (sourceNode: GraphNode | null): string[] => {
  if (!sourceNode) return [];
  const imageSettings = sourceNode.settings as ImageSettingsLike | undefined;

  if (sourceNode.type === 'input-image') {
    return sourceNode.content ? [sourceNode.content] : [];
  }

  if (sourceNode.type === 'preview') {
    if (
      Array.isArray(sourceNode.selectedPreviewImages) &&
      sourceNode.selectedPreviewImages.length > 0
    ) {
      return sourceNode.selectedPreviewImages.filter(Boolean);
    }
    if (sourceNode.selectedPreviewImage) return [sourceNode.selectedPreviewImage];
    if (sourceNode.content) return [sourceNode.content];
    if (Array.isArray(sourceNode.previewMjImages) && sourceNode.previewMjImages.length > 0) {
      return sourceNode.previewMjImages.filter(Boolean);
    }
    return [];
  }

  const imageUrls = Array.isArray(imageSettings?.imageUrls)
    ? imageSettings.imageUrls.filter(Boolean)
    : [];
  if (imageUrls.length > 0) return imageUrls;
  if (imageSettings?.imageUrl) return [imageSettings.imageUrl];
  if (sourceNode.content) return [sourceNode.content];

  return [];
};

const dedupe = (items: string[]) => Array.from(new Set(items.filter(Boolean)));

const parseReferenceMapPayload = (text?: string): ReferenceMapPayload | null => {
  if (!text) return null;
  try {
    const parsed = JSON.parse(text) as ReferenceMapPayload;
    return Array.isArray(parsed.shots) ? parsed : null;
  } catch {
    return null;
  }
};

const isLocalReferenceUrl = (value: string) =>
  /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//i.test(value) ||
  value.startsWith('blob:') ||
  value.startsWith('/file/');

const blobToDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
        return;
      }
      reject(new Error('\u53c2\u8003\u56fe\u8f6c Base64 \u5931\u8d25'));
    };
    reader.onerror = () =>
      reject(reader.error || new Error('\u53c2\u8003\u56fe\u8bfb\u53d6\u5931\u8d25'));
    reader.readAsDataURL(blob);
  });

const normalizeGrsaiReferenceInputs = async (inputs: string[]) => {
  const normalized = await Promise.all(
    dedupe(inputs).map(async (input) => {
      if (!input) return '';
      if (input.startsWith('data:')) return input;
      if (!isLocalReferenceUrl(input)) return input;

      const response = await fetch(input);
      if (!response.ok) {
        throw new Error(
          `闂傚倸鍊搁崐鎼佸磹閹间礁纾瑰瀣捣閻棗銆掑锝呬壕濡ょ姷鍋涢ˇ鐢稿极閹剧粯鍋愰柛鎰紦閻㈠姊绘笟鈧褔藝椤愶箑鐤炬繛鎴炶壘椤ユ岸鏌ｉ悢绋挎珵鐟滅増甯楅崑鎰偓鐟板閸犳牠宕滄导瀛樷拺缂備焦锚缁楁帡鏌ｈ箛鏂垮摵濠碉紕鏁诲畷鐔碱敍濮橀硸鍞洪梻浣虹《閸撴繈濡甸悙瀵哥彾闁哄洢鍨洪埛鎺懨归敐鍛暈闁瑰弶鎮傞弻娑㈡晲閸愩劌濮﹂悗瑙勬礃閸ㄥ灝鐣烽悢纰辨晬婵炴垶姘ㄩ弳銏＄節閻㈤潧啸妞わ綀妫勫嵄闁告稒娼欓崹鍌毭归崗鍏肩稇閻熸瑱绠撻幃妤呮晲鎼粹€冲箣闂佺顑嗛幐鎼侊綖濠靛鏁囬柣鎰级閹虫瑩姊绘担绛嬪殐闁哥姵鐗滅槐鐐寸節閸屾粍娈鹃梺鍓插亝濞叉牗鍎梻渚€娼ч敍蹇涘川椤愵澀鐢荤紓鍌氬€搁崐鎼佸磹閻戣姤鍊块柨鏇氶檷娴滃綊鏌涢幇闈涙灍闁稿﹨鍩栫换婵嬫濞戝崬鍓梺閫炲苯澧剧紒鐘虫尭閻ｉ绮欑拠鐐閸┾偓妞ゆ帒鍊绘稉宥嗘叏濡灝鐓愰柣鎾寸懄缁绘盯宕煎┑鍫滆檸闂佸搫顑冮崐妤冩閹捐閱囬柕澶堝€栭崰姘舵⒑閸濆嫮鐒跨紓宥勭窔楠炲啴濮€閵堝懍绱堕梺闈涱檧缁犳垵鈻撹箛鏇犵＝闁稿本鐟ㄩ崗灞解攽椤旂偓鏆鐐村灴瀹曟儼顧侀柛?{response.status}`,
        );
      }

      const blob = await response.blob();
      return blobToDataUrl(blob);
    }),
  );

  return normalized.filter(Boolean);
};

const composePrompt = (globalPrompt: string | undefined, beatPrompt: string) => {
  const prefix = String(globalPrompt || '').trim();
  const suffix = String(beatPrompt || '').trim();
  if (prefix && suffix) return `${prefix}\n\n${suffix}`;
  return prefix || suffix;
};

const BEAT_TIMEOUT_MS = 3 * 60 * 1000;

export const NineGridGenerateNode = ({
  node,
  theme,
  apiConfigs,
  history,
  updateNodeSettings,
  getConnectedTextNodes,
  getInputConnections,
  getConnectedSourceNodeByType,
  getNodeById,
  startGeneration,
  addNode,
  setLightboxItem,
  setLightboxOpen,
}: NineGridGenerateNodeProps) => {
  const upstreamTexts = getConnectedTextNodes(node.id);
  const splitterNode = getConnectedSourceNodeByType
    ? (getConnectedSourceNodeByType(
        node.id,
        'nine-grid-splitter',
      ) as GraphNodeByType<'nine-grid-splitter'> | null)
    : null;
  const referenceMapNode = getConnectedSourceNodeByType
    ? (getConnectedSourceNodeByType(
        node.id,
        'nine-grid-reference-map',
      ) as GraphNodeByType<'nine-grid-reference-map'> | null)
    : null;

  const referenceMapPayload = useMemo(
    () => parseReferenceMapPayload(referenceMapNode?.settings?.outputText),
    [referenceMapNode?.settings?.outputText],
  );

  const hasTextSource =
    Boolean(splitterNode) || Boolean(referenceMapNode) || upstreamTexts.length > 0;
  const resolvedInput =
    splitterNode?.settings?.inputText ||
    (upstreamTexts.length > 0 ? upstreamTexts.join('\n\n') : node.settings?.inputText || '');

  const referenceImages = useMemo(() => {
    if (!getInputConnections || !getNodeById) return [];
    const connections = getInputConnections(node.id);
    const refs = connections.flatMap((connection) => {
      const sourceNode = getNodeById(connection.from);
      if (!sourceNode) return [];
      if (
        sourceNode.type === 'text-node' ||
        sourceNode.type === 'nine-grid-splitter' ||
        sourceNode.type === 'nine-grid-reference-map' ||
        sourceNode.type === 'script-beat' ||
        sourceNode.type === 'intelligent-episode' ||
        sourceNode.type === 'element-extract' ||
        sourceNode.type === 'asset-splitter' ||
        sourceNode.type === 'episode-splitter' ||
        sourceNode.type === 'camera-node'
      ) {
        return [];
      }
      return extractImagesFromNode(sourceNode);
    });
    return dedupe(refs);
  }, [getInputConnections, getNodeById, node.id]);

  const selectedGridIndex =
    splitterNode?.settings?.selectedGridIndex || node.settings?.selectedGridIndex || 0;
  const { plan, error } = useMemo(() => {
    if (referenceMapPayload && Array.isArray(referenceMapPayload.shots)) {
      return {
        plan: {
          gridIndex: referenceMapPayload.gridIndex || 1,
          episodeId: referenceMapPayload.episodeId || 'ep01',
          title: referenceMapPayload.title || '\u672a\u547d\u540d\u4e5d\u5bab\u683c',
          description: referenceMapPayload.description || '',
          scenes: Array.isArray(referenceMapPayload.scenes) ? referenceMapPayload.scenes : [],
          beats: referenceMapPayload.shots.map((shot, index) => ({
            slotNumber: shot.slotNumber || index + 1,
            title: shot.title || '',
            content: shot.content || shot.text || '',
            text: shot.text || shot.content || '',
          })),
          text: '',
        },
        error: null,
      };
    }

    return resolveNineGridPlan(resolvedInput, selectedGridIndex);
  }, [referenceMapPayload, resolvedInput, selectedGridIndex]);

  const imageModels = useMemo(
    () => apiConfigs.filter((config) => config.type === 'Image'),
    [apiConfigs],
  );
  const selectedModelId = node.settings?.model || imageModels[0]?.id || '';
  const selectedModelConfig = useMemo(
    () => imageModels.find((config) => config.id === selectedModelId) || null,
    [imageModels, selectedModelId],
  );
  const isGrsaiModel = useMemo(() => {
    const id = String(selectedModelConfig?.id || '').toLowerCase();
    const provider = String(selectedModelConfig?.provider || '').toLowerCase();
    const url = String(selectedModelConfig?.url || '').toLowerCase();
    return id.includes('grsai') || provider.includes('grsai') || url.includes('grsai.dakka.com.cn');
  }, [selectedModelConfig]);
  const taskIds = node.settings?.taskIds || [];
  const beatStartedAt = node.settings?.beatStartedAt || [];
  const beatStatuses = node.settings?.beatStatuses || [];
  const beatErrors = node.settings?.beatErrors || [];
  const taskIdsRef = useRef(taskIds);
  const beatStartedAtRef = useRef(beatStartedAt);
  const beatStatusesRef = useRef(beatStatuses);
  const beatErrorsRef = useRef(beatErrors);
  const imageUrlsRef = useRef(node.settings?.imageUrls || []);
  taskIdsRef.current = taskIds;
  beatStartedAtRef.current = beatStartedAt;
  beatStatusesRef.current = beatStatuses;
  beatErrorsRef.current = beatErrors;
  imageUrlsRef.current = node.settings?.imageUrls || [];
  const taskStates = useMemo(() => {
    const count =
      plan?.beats.length ||
      node.settings?.totalBeats ||
      taskIds.length ||
      beatStatuses.length ||
      beatErrors.length;
    return Array.from({ length: count }, (_, index) => getTaskState(history, taskIds[index]));
  }, [
    beatErrors.length,
    beatStatuses.length,
    history,
    node.settings?.totalBeats,
    plan?.beats.length,
    taskIds,
  ]);
  const completedUrls = useMemo(() => {
    const historyUrls = taskStates.map((task) => task?.url || '');
    const hasAnyHistoryUrl = historyUrls.some(Boolean);
    if (hasAnyHistoryUrl) return historyUrls;
    return Array.isArray(node.settings?.imageUrls) ? node.settings.imageUrls : [];
  }, [node.settings?.imageUrls, taskStates]);

  useEffect(() => {
    if (taskIds.length === 0) return;

    const now = Date.now();
    const total = Math.max(
      plan?.beats.length || 0,
      taskIds.length,
      beatStartedAt.length,
      beatStatuses.length,
      (node.settings?.imageUrls || []).length,
    );
    const nextStatuses = Array.from({ length: total }, (_, index) => {
      const task = taskStates[index];
      const existingStatus = beatStatuses[index];
      const existingUrl = (node.settings?.imageUrls || [])[index] || '';
      const startedAt = beatStartedAt[index] || 0;
      const isTimedOut =
        startedAt > 0 && now - startedAt >= BEAT_TIMEOUT_MS && !task?.url && !existingUrl;
      if (task?.url) return 'completed';
      if (isTimedOut) return 'failed';
      if (task?.status) return task.status;
      if (existingUrl) return 'completed';
      return existingStatus || 'pending';
    });
    const nextErrors = Array.from({ length: total }, (_, index) => {
      const startedAt = beatStartedAt[index] || 0;
      const existingUrl = (node.settings?.imageUrls || [])[index] || '';
      const task = taskStates[index];
      const isTimedOut =
        startedAt > 0 && now - startedAt >= BEAT_TIMEOUT_MS && !task?.url && !existingUrl;
      if (isTimedOut) return '\u5355\u683c\u751f\u6210\u8d85\u65f6\uff083\u5206\u949f\uff09';
      return task?.errorMsg || beatErrors[index] || '';
    });
    const finishedCount = nextStatuses.filter((status) =>
      ['completed', 'failed', 'canceled'].includes(status || ''),
    ).length;
    const running = nextStatuses.some((status) => status === 'generating');
    const progress = total > 0 ? Math.round((finishedCount / total) * 100) : 0;

    const imageUrlsChanged =
      JSON.stringify(node.settings?.imageUrls || []) !== JSON.stringify(completedUrls);
    const progressChanged = (node.settings?.progress || 0) !== progress;
    const generatingChanged = Boolean(node.settings?.isGenerating) !== running;
    const statusesChanged =
      JSON.stringify(node.settings?.beatStatuses || []) !== JSON.stringify(nextStatuses);
    const errorsChanged =
      JSON.stringify(node.settings?.beatErrors || []) !== JSON.stringify(nextErrors);

    if (
      imageUrlsChanged ||
      progressChanged ||
      generatingChanged ||
      statusesChanged ||
      errorsChanged
    ) {
      updateNodeSettings(node.id, {
        imageUrls: completedUrls,
        beatStatuses: nextStatuses,
        beatErrors: nextErrors,
        progress,
        isGenerating: running,
        lastGenerated: completedUrls.length > 0 ? Date.now() : node.settings?.lastGenerated,
      });
    }
  }, [
    completedUrls,
    node.id,
    node.settings?.beatStartedAt,
    node.settings?.beatErrors,
    node.settings?.beatStatuses,
    node.settings?.imageUrls,
    node.settings?.isGenerating,
    node.settings?.lastGenerated,
    node.settings?.progress,
    beatStartedAt.length,
    taskIds.length,
    taskStates,
    updateNodeSettings,
  ]);

  const handleGenerate = async () => {
    if (!plan) {
      alert(
        error ||
          '\u8bf7\u5148\u63a5\u5165\u4e5d\u5bab\u683c\u62c6\u89e3\u8282\u70b9\uff0c\u6216\u8f93\u5165\u4e00\u5f20\u4e5d\u5bab\u683c\u6587\u672c',
      );
      return;
    }

    const model = selectedModelId;
    if (!model) {
      alert('\u8bf7\u5148\u9009\u62e9\u751f\u56fe\u6a21\u578b');
      return;
    }

    updateNodeSettings(node.id, {
      isGenerating: true,
      progress: 0,
      error: null,
      selectedGridIndex: plan.gridIndex - 1,
      totalBeats: plan.beats.length,
      taskIds: [],
      imageUrls: [],
      selectedImageIndex: null,
    });

    const submittedTaskIds: string[] = [];

    try {
      if (isGrsaiModel) {
        const baseUrl = String(selectedModelConfig?.url || 'https://grsai.dakka.com.cn').trim();
        const apiKey = String(selectedModelConfig?.key || '').trim();

        if (!apiKey) {
          throw new Error(
            '\\u8bf7\\u5148\\u5728 GRSAI \\u63a5\\u53e3\\u914d\\u7f6e\\u4e2d\\u586b\\u5199 API Key',
          );
        }

        const generatedUrls: string[] = [];

        for (let index = 0; index < plan.beats.length; index += 1) {
          const beat = plan.beats[index];
          const prompt = composePrompt(
            node.settings?.globalPrompt,
            (beat.text || beat.content || '').trim(),
          );
          const shotReference = referenceMapPayload?.shots?.find(
            (shot) => shot.slotNumber === beat.slotNumber,
          );
          const perShotRefs = shotReference?.referenceImageUrls || [];
          const selectedReferenceCount =
            (shotReference?.references?.characters?.length || 0) +
            (shotReference?.references?.scenes?.length || 0) +
            (shotReference?.references?.props?.length || 0);
          const rawReferenceInputs = perShotRefs.length > 0 ? perShotRefs : referenceImages;
          const normalizedReferenceInputs = await normalizeGrsaiReferenceInputs(rawReferenceInputs);

          if (selectedReferenceCount > 0 && normalizedReferenceInputs.length === 0) {
            throw new Error(
              `\\u7b2c ${index + 1} \\u683c\\u5df2\\u9009\\u62e9\\u53c2\\u8003\\u9879\\uff0c\\u4f46\\u672a\\u627e\\u5230\\u53ef\\u7528\\u53c2\\u8003\\u56fe`,
            );
          }

          const created = await createGrsaiImageJob(baseUrl, apiKey, {
            model: String(selectedModelConfig?.modelName || 'nano-banana-2'),
            prompt,
            aspectRatio: node.settings?.ratio || '16:9',
            imageSize:
              node.settings?.resolution === 'Auto' ? '1K' : node.settings?.resolution || '1K',
            urls: normalizedReferenceInputs,
            webHook: '-1',
            shutProgress: false,
          });

          const requestId = extractGrsaiRequestId(created);
          if (!requestId) {
            throw new Error('GRSAI createImageJob \\u672a\\u8fd4\\u56de request id');
          }

          const result = await pollGrsaiImageJob(baseUrl, apiKey, requestId, {
            pollIntervalMs: 1500,
            maxAttempts: Math.ceil(BEAT_TIMEOUT_MS / 1500),
          });
          const urls = extractGrsaiUrls(result);
          if (urls.length === 0) {
            throw new Error(
              '\\u7b2c ' +
                (index + 1) +
                ' \\u683c\\u751f\\u6210\\u6210\\u529f\\uff0c\\u4f46\\u6ca1\\u6709\\u8fd4\\u56de\\u56fe\\u7247 URL',
            );
          }

          generatedUrls.push(urls[0]);
          updateNodeSettings(node.id, {
            imageUrls: [...generatedUrls],
            progress: Math.round(((index + 1) / plan.beats.length) * 100),
            selectedImageIndex: generatedUrls.length > 0 ? 0 : null,
          });
        }

        updateNodeSettings(node.id, {
          taskIds: [],
          imageUrls: generatedUrls,
          isGenerating: false,
          progress: 100,
          error: null,
          selectedImageIndex: generatedUrls.length > 0 ? 0 : null,
          lastGenerated: Date.now(),
        });
        return;
      }

      for (let index = 0; index < plan.beats.length; index += 1) {
        const beat = plan.beats[index];
        const prompt = composePrompt(
          node.settings?.globalPrompt,
          (beat.text || beat.content || '').trim(),
        );
        const perShotRefs =
          referenceMapPayload?.shots?.find((shot) => shot.slotNumber === beat.slotNumber)
            ?.referenceImageUrls || [];
        const result = (await Promise.resolve(
          startGeneration(
            prompt,
            'image',
            perShotRefs.length > 0 ? perShotRefs : referenceImages,
            node.id,
            {
              model,
              ratio: node.settings?.ratio || '16:9',
              resolution: node.settings?.resolution || 'Auto',
            },
          ),
        )) as { taskId?: string } | void;

        const taskId = result && typeof result === 'object' ? result.taskId : undefined;
        if (taskId) {
          submittedTaskIds.push(taskId);
          updateNodeSettings(node.id, {
            taskIds: [...submittedTaskIds],
            progress: Math.round(((index + 1) / plan.beats.length) * 100),
          });
        }
      }

      updateNodeSettings(node.id, {
        taskIds: submittedTaskIds,
        isGenerating: submittedTaskIds.length > 0,
        error: null,
      });
    } catch (generationError) {
      const errorMessage =
        generationError instanceof Error
          ? generationError.message
          : '\u751f\u6210\u4e5d\u5bab\u683c\u5931\u8d25';
      updateNodeSettings(node.id, {
        isGenerating: false,
        error: errorMessage,
      });
    }
  };

  const buildBeatSnapshot = () => {
    const beatCount = plan?.beats.length || 0;
    return {
      taskIds: Array.from({ length: beatCount }, (_, index) => taskIdsRef.current[index] || ''),
      startedAt: Array.from(
        { length: beatCount },
        (_, index) => beatStartedAtRef.current[index] || 0,
      ),
      imageUrls: Array.from({ length: beatCount }, (_, index) => imageUrlsRef.current[index] || ''),
      statuses: Array.from(
        { length: beatCount },
        (_, index) =>
          beatStatusesRef.current[index] || (imageUrlsRef.current[index] ? 'completed' : 'pending'),
      ),
      errors: Array.from({ length: beatCount }, (_, index) => beatErrorsRef.current[index] || ''),
    };
  };

  const syncBeatSnapshot = (
    snapshot: {
      taskIds: string[];
      startedAt: number[];
      imageUrls: string[];
      statuses: string[];
      errors: string[];
    },
    selectedIndex: number | null,
  ) => {
    if (!plan) return;
    updateNodeSettings(node.id, {
      taskIds: [...snapshot.taskIds],
      beatStartedAt: [...snapshot.startedAt],
      imageUrls: [...snapshot.imageUrls],
      beatStatuses: [...snapshot.statuses],
      beatErrors: [...snapshot.errors],
      isGenerating: snapshot.statuses.some((status) => status === 'generating'),
      progress: Math.round(
        (snapshot.statuses.filter((status) =>
          ['completed', 'failed', 'canceled'].includes(status || ''),
        ).length /
          plan.beats.length) *
          100,
      ),
      selectedImageIndex: selectedIndex,
      totalBeats: plan.beats.length,
      lastGenerated: snapshot.imageUrls.some(Boolean) ? Date.now() : node.settings?.lastGenerated,
    });
  };

  const handleGenerateBeat = async (beatIndex: number) => {
    if (!plan) {
      alert(
        error ||
          '\u8bf7\u5148\u63a5\u5165\u4e5d\u5bab\u683c\u62c6\u89e3\u8282\u70b9\uff0c\u6216\u8f93\u5165\u4e00\u5f20\u4e5d\u5bab\u683c\u6587\u672c',
      );
      return;
    }

    const model = selectedModelId;
    if (!model) {
      alert('\u8bf7\u5148\u9009\u62e9\u751f\u56fe\u6a21\u578b');
      return;
    }

    const snapshot = buildBeatSnapshot();
    snapshot.taskIds[beatIndex] = '';
    snapshot.startedAt[beatIndex] = Date.now();
    snapshot.imageUrls[beatIndex] = '';
    snapshot.statuses[beatIndex] = 'generating';
    snapshot.errors[beatIndex] = '';
    updateNodeSettings(node.id, { error: null });
    syncBeatSnapshot(snapshot, beatIndex);

    try {
      const beat = plan.beats[beatIndex];
      const prompt = composePrompt(
        node.settings?.globalPrompt,
        (beat.text || beat.content || '').trim(),
      );
      const shotReference = referenceMapPayload?.shots?.find(
        (shot) => shot.slotNumber === beat.slotNumber,
      );
      const perShotRefs = shotReference?.referenceImageUrls || [];
      const rawReferenceInputs = perShotRefs.length > 0 ? perShotRefs : referenceImages;

      if (isGrsaiModel) {
        const baseUrl = String(selectedModelConfig?.url || 'https://grsai.dakka.com.cn').trim();
        const apiKey = String(selectedModelConfig?.key || '').trim();
        if (!apiKey)
          throw new Error(
            '闂傚倸鍊搁崐宄懊归崶褏鏆﹂柣銏㈩焾缁愭鏌熼柇锕€鏋涢柛銊︾箞楠炴牕菐椤掆偓閻忣亝绻涢崨顖毿ｅǎ鍥э躬婵″爼宕ㄩ鍏碱仩缂傚倷鑳舵慨鎶藉础閹惰棄钃熸繛鎴炃氬Σ鍫熸叏濡も偓閻楀﹪寮幆褉鏀?GRSAI 濠电姷鏁告慨鐑藉极閸涘﹥鍙忛柣鎴濐潟閳ь剙鍊块幐濠冪珶閳哄绉€规洏鍔戝鍫曞箣濠靛牃鍋撻鐑嗘富闁靛牆鎳愮粻浼存煟濡も偓濡繈骞冮悙鍝勫瀭妞ゆ劗濮崇花濠氭⒑閻熺増鎯堟俊顐ｎ殕缁傚秹宕滆绾惧ジ鏌涢幘妤€妫欓妤呮⒑閸涘﹦鎳冮柛鐔告綑閻ｅ嘲煤椤忓嫮鍔﹀銈嗗笂闂勫秵绂嶅鍫熺厵闁绘垶锚閻忋儲銇勮箛锝勯偗闁哄备鍓濋幏鍛鐎ｎ亝鎳欑紓鍌欒兌缁垶鎯勯鐐茬疇婵犻潧顑嗛悞浠嬫煥閺囨浜惧┑鐐茬墱閸欏啴寮昏鐎电厧鈻庨幋鐘樻粓姊洪崫鍕潶闁稿﹥鐗犻獮鍫ュΩ閳轰胶鐤€濡炪倖鍨煎Λ鍕妤ｅ啯鐓涚€广儱楠搁獮鏍煟閹惧瓨绀嬮柡宀嬬節瀹曞爼濡烽妷褌鐥梻浣瑰▕閺€閬嶅垂閸ф钃熸繛鎴炃氶弨浠嬫煕閳╁喚娈㈠ù灏栧亾婵犵數濮幏鍐礋椤掑偆妲伴梻渚€娼уú銈団偓姘嵆瀵偊宕掗悙鏉戔偓閿嬨亜閹哄秶鍔嶉柣锔芥崌閺岋絾鎯旈妶搴㈢秷濠电偞褰冪换妯虹暦瑜版帗鍤嶉柕澶堝€楃粻姘舵⒑閸撴彃浜濇繛鍙夌墵閹瑦绻濋崶銊у帗闂佸憡绻傜€氼剟寮搁敂鍓х＜?API Key',
          );

        const normalizedReferenceInputs = await normalizeGrsaiReferenceInputs(rawReferenceInputs);
        const created = await createGrsaiImageJob(baseUrl, apiKey, {
          model: String(selectedModelConfig?.modelName || 'nano-banana-2'),
          prompt,
          aspectRatio: node.settings?.ratio || '16:9',
          imageSize:
            node.settings?.resolution === 'Auto' ? '1K' : node.settings?.resolution || '1K',
          urls: normalizedReferenceInputs,
          webHook: '-1',
          shutProgress: false,
        });
        const requestId = extractGrsaiRequestId(created);
        if (!requestId)
          throw new Error(
            'GRSAI 闂傚倸鍊搁崐鎼佸磹閹间礁纾瑰瀣捣閻棗銆掑锝呬壕濡ょ姷鍋涢ˇ鐢稿极瀹ュ绀嬫い鎺嶇劍椤斿洦绻濆閿嬫緲閳ь剚娲熷畷顖涘鐎涙ê鍓瑰┑鐐叉閹稿鎮″▎鎾村€甸柣銏☆問閻掗箖宕崫銉х＜闁诡垎鍐◤缂備緡鍠楅悷鈺侇嚕婵犳碍鍋勯柣鎾虫捣閻ｉ箖鎮峰鍕煉鐎规洜鏁婚幃銏ゅ箹閻愭壆鐩庨梻浣稿暱閹碱偊宕锕€鍌ㄩ柟缁㈠枟閻撴瑦銇勯弮鍥т汗缂佸娅ｉ埀顒冾潐濞叉牠鎮ラ崗闂寸箚闁归棿绀佸敮閻熸粌绻樻俊鍫曟煥鐎ｂ晝绠氶梺缁樺姦娴滄粓鍩€椤戞儳鈧繂鐣烽幋鐐电懝闁逞屽墮閻ｇ兘骞囬鑺ユ杸闁诲函缍嗘禍锝夊箺閺囩偐鏀介柣鎰綑閻忥箓鏌ㄩ弴妤佹珔妞ゎ厼娲崺锟犲磼濡湱鐩庨梻浣烘嚀閹碱偄螞濡や胶顩查柟顖嗗本瀵岄梺闈涚墕濡绮╂ィ鍐╃厱闁靛鍊楅惌娆戔偓娈垮枛椤兘寮幇顓炵窞濠电儐娼块崝鎴﹀蓟閺囩喎绶炴繛鎴炴皑閺嗙姴鈹戦悙鑼妞ゃ劌锕獮鍐ㄎ旈埀顒勫煝閹捐鍨傛い鏃傛櫕娴滎亪姊绘担绛嬪殭缂佺粯鍨块幊婵囥偅閸愮偓鏅梺闈涱槴閺呮稓绮堢€ｎ偁浜滈柟鍝勭Ф椤︼箓鏌涢弬鎸庡殗婵﹥妞介獮鎰償閿濆洨鏆ゆ繝鐢靛仦濞兼瑩宕愰崹顔炬殾妞ゆ帒鍟ㄦ禍褰掓煙閻戞ɑ灏ㄩ柟?request id',
          );
        const result = await pollGrsaiImageJob(baseUrl, apiKey, requestId, {
          pollIntervalMs: 1500,
          maxAttempts: Math.ceil(BEAT_TIMEOUT_MS / 1500),
        });
        const urls = extractGrsaiUrls(result);
        if (urls.length === 0)
          throw new Error(
            `缂?${beat.slotNumber} 闂傚倸鍊搁崐鎼佸磹閹间礁纾瑰瀣捣閻棗銆掑锝呬壕濡ょ姷鍋為悧鐘汇€侀弴銏犖ч柛銉㈡櫇閸樼娀姊绘担铏瑰笡闁搞劎鍘ц灋闁告洦鍘奸ˉ姘攽閻樺磭顣查柣鎾寸懇閺岋絽螖閳ь剟鎮ф繝鍕偨闁哄被鍎查悡娑㈡倵閿濆倹娅囩紒鎰閺屸€崇暆閳ь剟宕伴弽顓犲祦闁硅揪绠戠粻娑㈡⒒閸喓鈯曟い鏂垮缁辨捇宕掑▎鎺戝帯婵犳鍨伴顓犳閻愬鐟归柍褜鍓欓锝嗙節濮橆厼浜滈梺绋跨箺閸嬫劙宕濋悜鑺モ拺闁圭瀛╃壕鐢告煕鐎ｎ偅灏版い銊ｅ劦閹瑧鈧數顭堥埛宀勬⒑閸濆嫮鐒跨紓宥佸亾缂備胶濮甸惄顖炵嵁濮椻偓瀵爼骞嬮悙鍏告倣闂傚倸鍊风粈渚€骞栭锕€瀚夋い鎺戝閸庡孩銇勯弽銊ュ毈闁搞倖娲橀妵鍕即濡も偓娴滈箖鎮楃憴鍕閻㈩垱甯￠敐鐐测攽鐎ｅ灚鏅ｉ梺缁橆焾鐏忔瑧绮欓崼銏㈢＝闁稿本鑹鹃埀顒佹倐瀹曟劕鐣￠幊濠傜秺瀹曞爼濡搁敐鍕煉闂備礁鎲＄缓鍧楀磿閹绘帞鏆﹂柡灞诲劜閻撴洟鏌熸导瀛樻锭闁哄绋撶槐鎺楁偑閳ь剟宕归崼鏇炶摕婵炴垶菤濡插牊绻涢崱妯哄缂佸娲よ灃闁绘﹢娼ф禍濂告煕閵娧冨妺缂佸矁椴哥换婵嬪炊閼稿灚娅栨繝娈垮枟閿曗晠宕滃璺虹９妞ゆ牜鍋為埛鎴︽煙閹澘袚闁轰浇椴哥换娑㈡嚑椤掆偓閺嬪孩銇勯銏㈢閻撱倖銇勮箛鎾愁仹缂佸崬鐖煎娲川婵犲啫顦╅梺鍛娒妶鎼佸Υ閸岀偛浼犻柛鏇炵仛鐎靛矂姊洪棃娑氬缂佺粯甯￠幃鐐綇閳哄啯锛忕紓鍌欓檷閸ㄧ懓顕ｉ绛嬫闁绘劖娼欓悘鏉戔攽椤旂懓浜鹃梻渚€娼ч悧鍡涘箠閹伴偊鏁囨繛宸簼閳锋垿鏌熺粙鍨劉缁惧墽鏁婚弻娑氣偓锝庡亝瀹曞矂鏌″畝瀣М妤犵偛娲、妤佺節閸涱厽鍎撻梻鍌欑閹碱偊鎯屾径宀€绀婂〒姘ｅ亾闁绘侗鍣ｅ畷鍫曨敆婢跺娅岄梻渚€鈧偛鑻晶浼存煟閵夘喕娴锋い锕€顕槐鎺撴綇閵娿儲璇為悗瑙勬礃鐢帡锝炲┑瀣闁绘劏鏅涘宥夋⒒?URL`,
          );
        const latestSnapshot = buildBeatSnapshot();
        latestSnapshot.startedAt[beatIndex] = 0;
        latestSnapshot.imageUrls[beatIndex] = urls[0];
        latestSnapshot.statuses[beatIndex] = 'completed';
        latestSnapshot.errors[beatIndex] = '';
        syncBeatSnapshot(latestSnapshot, beatIndex);
        return;
      }

      const result = (await Promise.resolve(
        startGeneration(prompt, 'image', rawReferenceInputs, node.id, {
          model,
          ratio: node.settings?.ratio || '16:9',
          resolution: node.settings?.resolution || 'Auto',
        }),
      )) as { taskId?: string } | void;

      const taskId = result && typeof result === 'object' ? result.taskId : undefined;
      if (!taskId) {
        throw new Error(
          '\u751f\u6210\u4efb\u52a1\u63d0\u4ea4\u6210\u529f\uff0c\u4f46\u6ca1\u6709\u8fd4\u56de\u4efb\u52a1 ID',
        );
      }

      const latestSnapshot = buildBeatSnapshot();
      latestSnapshot.startedAt[beatIndex] = Date.now();
      latestSnapshot.taskIds[beatIndex] = taskId;
      latestSnapshot.statuses[beatIndex] = 'generating';
      latestSnapshot.errors[beatIndex] = '';
      syncBeatSnapshot(latestSnapshot, beatIndex);
    } catch (beatError) {
      const latestSnapshot = buildBeatSnapshot();
      latestSnapshot.startedAt[beatIndex] = 0;
      latestSnapshot.statuses[beatIndex] = 'failed';
      latestSnapshot.errors[beatIndex] =
        beatError instanceof Error ? beatError.message : '\u5355\u683c\u751f\u6210\u5931\u8d25';
      syncBeatSnapshot(latestSnapshot, beatIndex);
      updateNodeSettings(node.id, {
        error: latestSnapshot.errors[beatIndex],
      });
    }
  };

  const handleRetryFailedBeats = async () => {
    if (!plan) return;
    const failedIndexes = plan.beats
      .map((_, index) => index)
      .filter(
        (index) =>
          beatStatuses[index] === 'failed' || !((node.settings?.imageUrls || [])[index] || ''),
      );

    if (failedIndexes.length === 0) {
      alert('\u5f53\u524d\u6ca1\u6709\u53ef\u91cd\u8bd5\u7684\u5931\u8d25\u683c');
      return;
    }

    for (const index of failedIndexes) {
      // eslint-disable-next-line no-await-in-loop
      await handleGenerateBeat(index);
    }
  };

  const handleSendToCanvas = () => {
    const availableUrls = completedUrls.filter(Boolean);
    if (availableUrls.length === 0) return;
    const baseX = (node.x ?? node.position?.x ?? 0) + (node.width || 520) + 180;
    const baseY = (node.y ?? node.position?.y ?? 0) + 90;
    availableUrls.forEach((url, index) => {
      addNode(
        'input-image',
        baseX + (index % 3) * 220,
        baseY + Math.floor(index / 3) * 220,
        null,
        url,
      );
    });
  };

  const handleSendBeatToCanvas = (imageUrl: string, beatIndex: number) => {
    if (!imageUrl) return;
    const baseX = (node.x ?? node.position?.x ?? 0) + (node.width || 520) + 180;
    const baseY = (node.y ?? node.position?.y ?? 0) + 90;
    addNode(
      'input-image',
      baseX + (beatIndex % 3) * 220,
      baseY + Math.floor(beatIndex / 3) * 220,
      null,
      imageUrl,
    );
  };

  const retryableCount = plan
    ? plan.beats.filter(
        (_, index) =>
          beatStatuses[index] === 'failed' || !((node.settings?.imageUrls || [])[index] || ''),
      ).length
    : 0;

  return (
    <div
      className={`relative flex h-full w-full flex-col transition-colors pointer-events-auto ${
        theme === 'dark' ? 'bg-zinc-900/80' : 'bg-zinc-100'
      }`}
    >
      <div
        className={`flex shrink-0 items-center justify-between border-b px-3 py-2 text-xs font-semibold ${
          theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <Boxes size={12} className="text-violet-500" />
          <span>{'\u4e5d\u5bab\u683c\u51fa\u56fe'}</span>
        </div>
        <span className="text-[10px] text-zinc-500">
          {plan ? `${plan.beats.length} \u683c` : '\u672a\u8fde\u63a5'}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
        <div>
          <label className="mb-1 block text-[10px] text-zinc-500">生图模型</label>
          <select
            value={node.settings?.model || ''}
            onChange={(e) => updateNodeSettings(node.id, { model: e.target.value })}
            className={`w-full rounded border px-2 py-1 text-xs ${
              theme === 'dark'
                ? 'border-zinc-700 bg-zinc-800 text-zinc-200'
                : 'border-zinc-300 bg-white text-zinc-800'
            }`}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <option value="">选择模型</option>
            {imageModels.map((config) => (
              <option key={config.id} value={config.id}>
                {formatApiConfigLabel(config)}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[10px] text-zinc-500">比例</label>
            <select
              value={node.settings?.ratio || '16:9'}
              onChange={(e) => updateNodeSettings(node.id, { ratio: e.target.value })}
              className={`w-full rounded border px-2 py-1 text-xs ${
                theme === 'dark'
                  ? 'border-zinc-700 bg-zinc-800 text-zinc-200'
                  : 'border-zinc-300 bg-white text-zinc-800'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <option value="16:9">16:9</option>
              <option value="9:16">9:16</option>
              <option value="1:1">1:1</option>
              <option value="4:3">4:3</option>
              <option value="3:4">3:4</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[10px] text-zinc-500">分辨率</label>
            <select
              value={node.settings?.resolution || 'Auto'}
              onChange={(e) => updateNodeSettings(node.id, { resolution: e.target.value })}
              className={`w-full rounded border px-2 py-1 text-xs ${
                theme === 'dark'
                  ? 'border-zinc-700 bg-zinc-800 text-zinc-200'
                  : 'border-zinc-300 bg-white text-zinc-800'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <option value="Auto">Auto</option>
              <option value="1K">1K</option>
              <option value="2K">2K</option>
              <option value="4K">4K</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[10px] text-zinc-500">全局提示词</label>
          <textarea
            value={node.settings?.globalPrompt || ''}
            onChange={(e) => updateNodeSettings(node.id, { globalPrompt: e.target.value })}
            placeholder="\\u76f4\\u63a5\\u5728\\u8fd9\\u91cc\\u8865\\u5145\\u7edf\\u4e00\\u98ce\\u683c\\u3001\\u89d2\\u8272\\u4e00\\u81f4\\u6027\\u3001\\u955c\\u5934\\u8bed\\u8a00\\u7b49\\u5168\\u5c40\\u8981\\u6c42"
            className={`min-h-20 w-full resize-y rounded border p-2 text-xs outline-none ${
              theme === 'dark'
                ? 'border-zinc-700 bg-zinc-800 text-zinc-200 placeholder-zinc-500'
                : 'border-zinc-300 bg-white text-zinc-800 placeholder-zinc-400'
            }`}
            onMouseDown={(e) => e.stopPropagation()}
          />
        </div>

        {hasTextSource ? (
          <div className="rounded border border-dashed border-zinc-300 px-2 py-2 text-[10px] text-zinc-500">
            当前文本来自上游九宫格拆解或参考分配节点，输入框已自动同步。
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <label className="text-[10px] text-zinc-500">当前九宫格文本</label>
            <textarea
              value={resolvedInput}
              onChange={(e) => updateNodeSettings(node.id, { inputText: e.target.value })}
              placeholder="\\u8f93\\u5165\\u6216\\u7c98\\u8d34\\u4e00\\u5f20\\u4e5d\\u5bab\\u683c\\u6587\\u672c\\uff1b\\u5982\\u679c\\u5df2\\u8fde\\u63a5\\u4e0a\\u6e38\\u8282\\u70b9\\uff0c\\u8fd9\\u91cc\\u4f1a\\u81ea\\u52a8\\u540c\\u6b65"
              className={`min-h-24 w-full resize-y rounded border p-2 text-xs outline-none ${
                theme === 'dark'
                  ? 'border-zinc-700 bg-zinc-800 text-zinc-200 placeholder-zinc-500'
                  : 'border-zinc-300 bg-white text-zinc-800 placeholder-zinc-400'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            />
          </div>
        )}

        <div
          className={`rounded border px-3 py-2 ${
            theme === 'dark'
              ? 'border-zinc-700 bg-zinc-800/60 text-zinc-200'
              : 'border-zinc-200 bg-white text-zinc-800'
          }`}
        >
          <div className="text-[11px] font-semibold">{'\u53c2\u8003\u56fe\u63a5\u5165'}</div>
          <div className="mt-1 text-[10px] leading-4 text-zinc-500">
            {
              '\u76f4\u63a5\u62d6\u5165\u56fe\u7247\u8282\u70b9\u65f6\uff0c\u4f1a\u4f5c\u4e3a\u5168\u5c40\u53c2\u8003\u56fe\u751f\u6548\uff1b\u5982\u679c\u4e0a\u6e38\u63a5\u4e86\u4e5d\u5bab\u683c\u53c2\u8003\u5206\u914d\uff0c\u5219\u4f18\u5148\u4f7f\u7528\u6bcf\u4e00\u683c\u5355\u72ec\u7684\u53c2\u8003\u56fe\u8bf7\u6c42\u3002'
            }
          </div>
          <div className="mt-2 text-[10px] text-zinc-500">
            {referenceMapPayload
              ? '\u5df2\u542f\u7528\u9010\u683c\u53c2\u8003\u56fe\uff0c\u751f\u6210\u65f6\u4f1a\u6309\u6bcf\u683c\u5f15\u7528\u8bf7\u6c42\u3002'
              : referenceImages.length > 0
                ? `\u5df2\u63a5\u5165 ${referenceImages.length} \u5f20\u5168\u5c40\u53c2\u8003\u56fe\uff0c\u672a\u8fde\u63a5\u4e5d\u5bab\u683c\u53c2\u8003\u5206\u914d\u65f6\u4f1a\u5171\u4eab\u7ed9\u6240\u6709\u683c\u5b50\u3002`
                : '\u5f53\u524d JSON \u6765\u81ea\u4e0a\u6e38\u8282\u70b9\uff0c\u8f93\u5165\u6846\u5df2\u81ea\u52a8\u5ffd\u7565\u3002'}
          </div>
          {referenceImages.length > 0 ? (
            <div className="mt-2 grid grid-cols-4 gap-2">
              {referenceImages.slice(0, 8).map((url, index) => (
                <img
                  key={`${url}-${index}`}
                  src={url}
                  alt={`ref-${index + 1}`}
                  className="aspect-square w-full rounded border border-zinc-200 object-cover"
                  onMouseDown={(e) => e.stopPropagation()}
                />
              ))}
            </div>
          ) : null}
        </div>

        {plan ? (
          <div
            className={`rounded border px-3 py-3 ${
              theme === 'dark'
                ? 'border-zinc-700 bg-zinc-800/60 text-zinc-200'
                : 'border-zinc-200 bg-white text-zinc-800'
            }`}
          >
            <div className="text-sm font-semibold">{plan.title}</div>
            <div className="mt-1 text-[11px] leading-5 text-zinc-500">{plan.description}</div>
            {plan.scenes.length > 0 ? (
              <div className="mt-2 text-[11px] text-zinc-500">
                {'\u573a\u666f\uff1a' + plan.scenes.join('\u3001')}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="rounded border border-amber-200 bg-amber-50 px-2 py-2 text-[10px] text-amber-700">
            {error ||
              '\u8bf7\u5148\u8f93\u5165\u6216\u8fde\u63a5\u4e00\u5f20\u4e5d\u5bab\u683c\u6587\u672c'}
          </div>
        )}

        {plan ? (
          <div className="grid grid-cols-3 gap-2">
            {plan.beats.map((beat, index) => {
              const task = taskStates[index];
              const fallbackImageUrl = Array.isArray(node.settings?.imageUrls)
                ? node.settings.imageUrls[index] || ''
                : '';
              const imageUrl = task?.url || fallbackImageUrl;
              const status =
                task?.status || beatStatuses[index] || (imageUrl ? 'completed' : 'pending');
              const statusLabel =
                status === 'completed'
                  ? '\u5df2\u5b8c\u6210'
                  : status === 'failed'
                    ? '\u5931\u8d25'
                    : status === 'generating' || status === 'pending'
                      ? '\u751f\u6210\u4e2d'
                      : status;
              const perShotRefs =
                referenceMapPayload?.shots?.find((shot) => shot.slotNumber === beat.slotNumber)
                  ?.referenceImageUrls || referenceImages;

              return (
                <div
                  key={`${plan.gridIndex}-${beat.slotNumber}`}
                  className={`rounded border p-2 ${
                    theme === 'dark'
                      ? 'border-zinc-700 bg-zinc-800/60 text-zinc-200'
                      : 'border-zinc-200 bg-white text-zinc-800'
                  }`}
                >
                  <div className="text-[10px] font-semibold">{'格' + beat.slotNumber}</div>
                  <div className="mt-1 line-clamp-4 text-[10px] leading-4 text-zinc-500">
                    {beat.content}
                  </div>
                  <div className="mt-1 text-[10px] text-zinc-400">{'状态：' + statusLabel}</div>
                  <div className="mt-1 text-[10px] text-zinc-400">
                    {'参考图 ' + perShotRefs.length + ' 张'}
                  </div>
                  <button
                    className={`mt-2 w-full rounded px-2 py-1 text-[10px] font-medium ${
                      status === 'generating'
                        ? 'cursor-not-allowed bg-zinc-300 text-white'
                        : 'bg-violet-600 text-white hover:bg-violet-500'
                    }`}
                    disabled={status === 'generating'}
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={() => void handleGenerateBeat(index)}
                  >
                    {imageUrl ? '重绘本格' : '生成本格'}
                  </button>
                  {imageUrl ? (
                    <button
                      className={`mt-1 w-full rounded border px-2 py-1 text-[10px] font-medium transition-colors ${
                        theme === 'dark'
                          ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                          : 'border-zinc-300 text-zinc-700 hover:bg-zinc-100'
                      }`}
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={() => handleSendBeatToCanvas(imageUrl, index)}
                    >
                      闂傚倸鍊搁崐鎼佸磹閹间礁纾瑰瀣捣閻棗銆掑锝呬壕濡ょ姷鍋涢ˇ鐢稿极閹剧粯鍋愰柛鎰紦閻㈠姊绘担鐟邦嚋婵炲弶鐗犲畷鎰板箹娴ｇ鐎梺绋跨灱閸嬬偤鎮￠弴鐘冲枑閹兼番鍔婇埀顒€鍟村畷銊р偓娑櫭埀顒€娼￠弻娑⑩€﹂幋婵呯按婵炲瓨绮嶇划鎾诲蓟閻斿憡缍囬柛鎾楀惙鎴犵磼缂併垹骞栭柣鏍с偢瀵鈽夐姀鐘愁棟闁荤姵浜介崜閬嶆晲閸モ晝锛滅紓鍌欑劍椤洨绮婚悙鐑樼厱闁宠鍎虫禍鐐繆閻愵亜鈧牜鏁繝鍕焼濞撴埃鍋撴い銏″哺閺屽棗顓奸崱娆忓箰濠电姰鍨煎▔娑㈩敄閸涘瓨鍊堕柕澶嗘櫆閻撴洟鏌ｉ幇鍏哥盎濠殿喖鍊归幈銊︾節閸涱噮浠╃紓浣介哺鐢帟鐏掗柣鐘叉穿鐏忔瑩銆傞幓鎺嗘斀閹烘娊宕愬Δ浣瑰弿闁汇垻顭堢粻鏍煕瀹€鈧崑娑氱不閺嶎厽鐓ラ柣鏂挎惈瀛濈紒鐐劤閵堟悂寮婚敐澶婄疀妞ゆ帒顦▓鍫曟⒑閸涘⊕鑲╁垝濞嗗浚娼栨繛宸簼椤ュ牊绻涢幋娆忕伄鐎规洦浜炵槐鎾诲磼濮樻瘷銏′繆椤愶絿绠撻柣锝囧厴濡啫鈽夐幒鎾垛偓濠氭⒑閻熼偊鍤熷┑顔惧厴閺?
                    </button>
                  ) : null}
                  <div className="mt-2 aspect-square overflow-hidden rounded bg-zinc-900/5">
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt={`beat-${beat.slotNumber}`}
                        className="h-full w-full cursor-pointer object-cover"
                        onMouseDown={(e) => e.stopPropagation()}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          setLightboxItem({
                            id: task?.id || `${node.id}-${beat.slotNumber}`,
                            url: imageUrl,
                            type: 'image',
                          });
                          setLightboxOpen(true);
                        }}
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[10px] text-zinc-400">
                        {statusLabel}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>

      <div className="flex shrink-0 flex-col gap-2 border-t px-3 py-2">
        <div className="flex items-center gap-2">
          <button
            className={`rounded border px-3 py-2 text-xs font-medium transition-colors ${
              retryableCount === 0 || node.settings?.isGenerating
                ? 'cursor-not-allowed border-zinc-200 text-zinc-400'
                : theme === 'dark'
                  ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                  : 'border-zinc-300 text-zinc-700 hover:bg-zinc-200'
            }`}
            disabled={retryableCount === 0 || node.settings?.isGenerating}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => void handleRetryFailedBeats()}
            title="\u53ea\u91cd\u8bd5\u5931\u8d25\u6216\u672a\u51fa\u56fe\u7684\u683c\u5b50"
          >
            {'\u53ea\u91cd\u8bd5\u5931\u8d25\u683c'}
          </button>
          <button
            className={`flex-1 rounded py-2 text-xs font-medium transition-colors ${
              node.settings?.isGenerating
                ? 'cursor-not-allowed bg-zinc-400 text-white'
                : 'bg-violet-600 text-white hover:bg-violet-500'
            }`}
            disabled={node.settings?.isGenerating || !plan}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={handleGenerate}
          >
            <span className="inline-flex items-center gap-1.5">
              <Play size={12} />
              {node.settings?.isGenerating
                ? '\u6279\u91cf\u751f\u6210\u4e2d...'
                : '\u751f\u6210\u5f53\u524d\u4e5d\u5bab\u683c'}
            </span>
          </button>
          <button
            className={`rounded border px-3 py-2 text-xs font-medium transition-colors ${
              completedUrls.filter(Boolean).length === 0
                ? 'cursor-not-allowed border-zinc-200 text-zinc-400'
                : theme === 'dark'
                  ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                  : 'border-zinc-300 text-zinc-700 hover:bg-zinc-200'
            }`}
            disabled={completedUrls.filter(Boolean).length === 0}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={handleSendToCanvas}
            title="\u628a\u5df2\u5b8c\u6210\u56fe\u7247\u94fa\u5230\u753b\u5e03"
          >
            <ImagePlus size={12} />
          </button>
        </div>
        <button
          className={`w-full rounded py-2 text-xs font-medium transition-colors ${
            completedUrls.filter(Boolean).length === 0
              ? 'cursor-not-allowed bg-zinc-300 text-white'
              : 'bg-emerald-600 text-white hover:bg-emerald-500'
          }`}
          disabled={completedUrls.filter(Boolean).length === 0}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={handleSendToCanvas}
        >
          {'\u53d1\u9001\u5230\u753b\u5e03'}
        </button>
        <div className="text-[10px] text-zinc-500">
          {taskIds.length > 0
            ? `\u4efb\u52a1 ${taskIds.length} \u4e2a\uff0c\u5df2\u5b8c\u6210 ${completedUrls.filter(Boolean).length} \u4e2a\uff0c\u8fdb\u5ea6 ${node.settings?.progress || 0}%`
            : '\u6bcf\u4e00\u683c\u76f4\u63a5\u4f7f\u7528\u8be5\u683c\u6587\u672c\u4f5c\u4e3a API \u63d0\u793a\u8bcd\uff1b\u5982\u679c\u4e0a\u6e38\u63a5\u4e86\u4e5d\u5bab\u683c\u53c2\u8003\u5206\u914d\uff0c\u4f1a\u4f18\u5148\u6309\u6bcf\u683c\u53c2\u8003\u56fe\u8bf7\u6c42\u3002'}
        </div>
        {node.settings?.error ? (
          <div className="text-[10px] text-red-500">{node.settings.error}</div>
        ) : null}
      </div>
    </div>
  );
};
