import { useEffect, useMemo, useRef } from 'react';
import { Boxes, ImagePlus, Play, RefreshCw } from 'lucide-react';
import type { GraphConnection, GraphNodeByType } from '../../../../domains/types/graphTypes';
import type { HistoryItem } from '../../../../domains/types/historyTypes';
import type {
  AssetBatchGenerateItem,
  AssetBatchGenerateSettings,
  AssetSplitterCategory,
} from '../../../types';
import type { ApiConfig } from '../../../../stores/apiConfigStore';
import { getAssetCategoryLabel, parseAssetDocument } from '../../../../domains/text/assetSplitter';
import { formatApiConfigLabel } from '../../../../utils/apiConfigLabel';

type NodeAction = (...args: unknown[]) => void;
type AsyncNodeAction = (...args: unknown[]) => Promise<unknown> | unknown;

type AssetBatchGenerateNodeProps = {
  node: GraphNodeByType<'asset-batch-generate'>;
  theme: string;
  apiConfigs: ApiConfig[];
  history: HistoryItem[];
  updateNodeSettings: (nodeId: string, updates: Partial<AssetBatchGenerateSettings>) => void;
  getConnectedTextNodes: (nodeId: string) => string[];
  getInputConnections?: (nodeId: string, inputType?: string) => GraphConnection[];
  getConnectedSourceNodeByType?: (
    nodeId: string,
    types: string | string[],
  ) => GraphNodeByType<'asset-splitter' | 'element-extract'> | null;
  startGeneration: AsyncNodeAction;
  addNode: NodeAction;
  setLightboxItem: NodeAction;
  setLightboxOpen: (value: boolean) => void;
};

type TaskState = {
  taskId?: string;
  status: string;
  imageUrl: string;
  error: string;
};

const CATEGORY_ORDER: AssetSplitterCategory[] = ['characters', 'scenes', 'props'];

const getTaskState = (
  history: HistoryItem[],
  nodeId: string,
  batchItem: AssetBatchGenerateItem,
): TaskState | null => {
  let item = batchItem.taskId ? history.find((entry) => entry.id === batchItem.taskId) : undefined;

  if (!item && batchItem.prompt) {
    const requestFloor = (batchItem.requestedAt || 0) - 2000;
    item = history.find(
      (entry) =>
        entry.type === 'image' &&
        entry.sourceNodeId === nodeId &&
        entry.prompt === batchItem.prompt &&
        (entry.startTime || 0) >= requestFloor,
    );
  }

  if (!item) return null;
  return {
    taskId: item.id,
    status: item.status || 'pending',
    imageUrl:
      item.url ||
      item.resultUrl ||
      item.originalUrl ||
      item.urls?.[0] ||
      item.resultUrls?.[0] ||
      item.mjImages?.[0] ||
      '',
    error: item.errorMsg || '',
  };
};

const emptyCategoryMap = <T,>(factory: () => T): Record<AssetSplitterCategory, T> => ({
  characters: factory(),
  scenes: factory(),
  props: factory(),
});

export const AssetBatchGenerateNode = ({
  node,
  theme,
  apiConfigs,
  history,
  updateNodeSettings,
  getConnectedTextNodes,
  getInputConnections,
  getConnectedSourceNodeByType,
  startGeneration,
  addNode,
  setLightboxItem,
  setLightboxOpen,
}: AssetBatchGenerateNodeProps) => {
  const inputConnections = getInputConnections ? getInputConnections(node.id) : [];
  const hasUpstreamInput = inputConnections.length > 0;
  const upstreamTexts = getConnectedTextNodes(node.id);
  const sourceNode = getConnectedSourceNodeByType
    ? getConnectedSourceNodeByType(node.id, ['asset-splitter', 'element-extract'])
    : null;

  const resolvedInput = useMemo(() => {
    if (sourceNode?.type === 'asset-splitter') return sourceNode.settings?.inputText || '';
    if (sourceNode?.type === 'element-extract') return sourceNode.settings?.outputText || '';
    if (upstreamTexts.length > 0) return upstreamTexts.join('\n\n');
    return node.settings?.inputText || '';
  }, [node.settings?.inputText, sourceNode, upstreamTexts]);

  const parsedDocument = useMemo(() => parseAssetDocument(resolvedInput), [resolvedInput]);
  const selectedCategory = node.settings?.selectedCategory || 'characters';
  const selectedItems = parsedDocument.itemsByCategory[selectedCategory] || [];
  const imageModels = useMemo(
    () => apiConfigs.filter((config) => config.type === 'Image'),
    [apiConfigs],
  );

  const categoryItems = {
    ...emptyCategoryMap<AssetBatchGenerateItem[]>(() => []),
    ...(node.settings?.categoryItems || {}),
  };
  const categoryImageUrls = {
    ...emptyCategoryMap<string[]>(() => []),
    ...(node.settings?.categoryImageUrls || {}),
  };
  const categoryProgress = {
    ...emptyCategoryMap<number>(() => 0),
    ...(node.settings?.categoryProgress || {}),
  };
  const categoryGenerating = {
    ...emptyCategoryMap<boolean>(() => false),
    ...(node.settings?.categoryGenerating || {}),
  };
  const categoryItemsRef = useRef(categoryItems);
  const categoryImageUrlsRef = useRef(categoryImageUrls);
  const categoryProgressRef = useRef(categoryProgress);
  const categoryGeneratingRef = useRef(categoryGenerating);
  categoryItemsRef.current = categoryItems;
  categoryImageUrlsRef.current = categoryImageUrls;
  categoryProgressRef.current = categoryProgress;
  categoryGeneratingRef.current = categoryGenerating;

  const historySignature = useMemo(
    () =>
      history
        .map(
          (item) =>
            `${item.id}:${item.status}:${item.url || item.resultUrl || ''}:${item.errorMsg || ''}`,
        )
        .join('|'),
    [history],
  );
  const categoryItemsSignature = useMemo(() => JSON.stringify(categoryItems), [categoryItems]);
  const categoryImageUrlsSignature = useMemo(
    () => JSON.stringify(categoryImageUrls),
    [categoryImageUrls],
  );
  const categoryProgressSignature = useMemo(
    () => JSON.stringify(categoryProgress),
    [categoryProgress],
  );
  const categoryGeneratingSignature = useMemo(
    () => JSON.stringify(categoryGenerating),
    [categoryGenerating],
  );

  const generatedItems = categoryItems[selectedCategory] || [];
  const completedUrls = (categoryImageUrls[selectedCategory] || []).filter(Boolean);
  const hasRetryTargets = generatedItems.some((item) => item.status === 'failed' || !item.imageUrl);

  useEffect(() => {
    const nextCategoryItems = { ...categoryItems };
    const nextCategoryImageUrls = { ...categoryImageUrls };
    const nextCategoryProgress = { ...categoryProgress };
    const nextCategoryGenerating = { ...categoryGenerating };

    let changed = false;
    let hasAnyCompleted = false;

    CATEGORY_ORDER.forEach((category) => {
      const currentItems = categoryItems[category] || [];
      if (currentItems.length === 0) return;

      const updatedItems = currentItems.map((item) => {
        const task = getTaskState(history, node.id, item);
        if (!task) return item;
        return {
          ...item,
          taskId: task.taskId || item.taskId,
          status: task.status,
          imageUrl: task.imageUrl || item.imageUrl,
          error: task.error || item.error,
        };
      });

      const nextCompletedUrls = updatedItems.map((item) => item.imageUrl || '').filter(Boolean);
      const finishedCount = updatedItems.filter(
        (item) => item.status === 'completed' || item.status === 'failed',
      ).length;
      const running = updatedItems.some((item) => item.status === 'generating');
      const progress =
        updatedItems.length > 0 ? Math.round((finishedCount / updatedItems.length) * 100) : 0;

      if (JSON.stringify(updatedItems) !== JSON.stringify(currentItems)) {
        nextCategoryItems[category] = updatedItems;
        changed = true;
      }
      if (JSON.stringify(nextCompletedUrls) !== JSON.stringify(categoryImageUrls[category] || [])) {
        nextCategoryImageUrls[category] = nextCompletedUrls;
        changed = true;
      }
      if ((categoryProgress[category] || 0) !== progress) {
        nextCategoryProgress[category] = progress;
        changed = true;
      }
      if (Boolean(categoryGenerating[category]) !== running) {
        nextCategoryGenerating[category] = running;
        changed = true;
      }
      if (nextCompletedUrls.length > 0) {
        hasAnyCompleted = true;
      }
    });

    if (changed) {
      const currentItems = nextCategoryItems[selectedCategory] || [];
      const currentUrls = nextCategoryImageUrls[selectedCategory] || [];
      const currentProgress = nextCategoryProgress[selectedCategory] || 0;
      const currentGenerating = Boolean(nextCategoryGenerating[selectedCategory]);

      updateNodeSettings(node.id, {
        categoryItems: nextCategoryItems,
        categoryImageUrls: nextCategoryImageUrls,
        categoryProgress: nextCategoryProgress,
        categoryGenerating: nextCategoryGenerating,
        items: currentItems,
        imageUrls: currentUrls,
        progress: currentProgress,
        isGenerating: currentGenerating,
        lastGenerated: hasAnyCompleted ? Date.now() : node.settings?.lastGenerated,
      });
    }
  }, [
    categoryGeneratingSignature,
    categoryImageUrlsSignature,
    categoryItemsSignature,
    categoryProgressSignature,
    historySignature,
    node.id,
    node.settings?.lastGenerated,
    selectedCategory,
    updateNodeSettings,
  ]);

  useEffect(() => {
    const currentItems = categoryItems[selectedCategory] || [];
    const currentUrls = categoryImageUrls[selectedCategory] || [];
    const currentProgress = categoryProgress[selectedCategory] || 0;
    const currentGenerating = Boolean(categoryGenerating[selectedCategory]);

    const itemsChanged =
      JSON.stringify(node.settings?.items || []) !== JSON.stringify(currentItems);
    const urlsChanged =
      JSON.stringify(node.settings?.imageUrls || []) !== JSON.stringify(currentUrls);
    const progressChanged = (node.settings?.progress || 0) !== currentProgress;
    const generatingChanged = Boolean(node.settings?.isGenerating) !== currentGenerating;

    if (itemsChanged || urlsChanged || progressChanged || generatingChanged) {
      updateNodeSettings(node.id, {
        generatedCategory: selectedCategory,
        items: currentItems,
        imageUrls: currentUrls,
        progress: currentProgress,
        isGenerating: currentGenerating,
        selectedImageIndex:
          currentUrls.length > 0
            ? Math.min(node.settings?.selectedImageIndex ?? 0, currentUrls.length - 1)
            : null,
      });
    }
  }, [
    categoryGeneratingSignature,
    categoryImageUrlsSignature,
    categoryItemsSignature,
    categoryProgressSignature,
    node.id,
    node.settings?.imageUrls,
    node.settings?.isGenerating,
    node.settings?.items,
    node.settings?.progress,
    node.settings?.selectedImageIndex,
    selectedCategory,
    updateNodeSettings,
  ]);

  const handleGenerate = (retryFailedOnly = false) => {
    if (selectedItems.length === 0 && !retryFailedOnly) {
      alert(`当前没有可生成的${getAssetCategoryLabel(selectedCategory)}`);
      return;
    }

    const model = node.settings?.model || imageModels[0]?.id || '';
    if (!model) {
      alert('请先选择生图模型');
      return;
    }

    let queue = selectedItems.map((item) => ({
      name: item.name,
      prompt: item.prompt,
    }));

    if (retryFailedOnly) {
      queue = generatedItems
        .filter((item) => item.status === 'failed' || !item.imageUrl)
        .map((item) => ({
          name: item.name,
          prompt: item.prompt,
        }));
    }

    if (queue.length === 0) {
      alert('没有需要重试的项目');
      return;
    }

    const now = Date.now();
    const initialItems: AssetBatchGenerateItem[] = retryFailedOnly
      ? generatedItems.map((item, index) =>
          item.status === 'failed' || !item.imageUrl
            ? {
                ...item,
                taskId: undefined,
                requestedAt: now + index,
                status: 'generating',
                imageUrl: '',
                error: null as string | null,
              }
            : item,
        )
      : queue.map((item, index) => ({
          name: item.name,
          prompt: item.prompt,
          requestedAt: now + index,
          status: 'generating',
          imageUrl: '',
          error: null as string | null,
        }));

    const preservedUrls = retryFailedOnly ? completedUrls : [];

    updateNodeSettings(node.id, {
      error: null,
      generatedCategory: selectedCategory,
      categoryItems: {
        ...categoryItemsRef.current,
        [selectedCategory]: initialItems,
      },
      categoryImageUrls: {
        ...categoryImageUrlsRef.current,
        [selectedCategory]: preservedUrls,
      },
      categoryProgress: {
        ...categoryProgressRef.current,
        [selectedCategory]: 0,
      },
      categoryGenerating: {
        ...categoryGeneratingRef.current,
        [selectedCategory]: true,
      },
      items: initialItems,
      imageUrls: preservedUrls,
      selectedImageIndex: null,
      progress: 0,
      isGenerating: true,
    });

    const requestTargets = initialItems
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => item.status === 'generating' && !item.taskId);

    requestTargets.forEach(({ item, index }) => {
      void Promise.resolve(
        startGeneration(item.prompt, 'image', null, node.id, {
          model,
          ratio: node.settings?.ratio || '16:9',
          resolution: node.settings?.resolution || 'Auto',
        }),
      )
        .then((result) => {
          const taskResult = result as { taskId?: string } | void;
          const taskId =
            taskResult && typeof taskResult === 'object' ? taskResult.taskId : undefined;
          if (!taskId) return;

          const currentItems = [
            ...((categoryItemsRef.current[selectedCategory] || []) as AssetBatchGenerateItem[]),
          ];
          if (!currentItems[index]) return;

          currentItems[index] = {
            ...currentItems[index],
            taskId,
            status: 'generating',
            error: null,
          };

          updateNodeSettings(node.id, {
            categoryItems: {
              ...categoryItemsRef.current,
              [selectedCategory]: currentItems,
            },
            items: currentItems,
            error: null,
          });
        })
        .catch((error: unknown) => {
          const currentItems = [
            ...((categoryItemsRef.current[selectedCategory] || []) as AssetBatchGenerateItem[]),
          ];
          if (!currentItems[index]) return;

          currentItems[index] = {
            ...currentItems[index],
            status: 'failed',
            error: error instanceof Error ? error.message : '任务提交失败',
          };

          const stillGenerating = currentItems.some((entry) => entry.status === 'generating');
          const completed = currentItems.filter(
            (entry) => entry.status === 'completed' || entry.status === 'failed',
          ).length;
          const progress = currentItems.length
            ? Math.round((completed / currentItems.length) * 100)
            : 0;

          updateNodeSettings(node.id, {
            categoryItems: {
              ...categoryItemsRef.current,
              [selectedCategory]: currentItems,
            },
            categoryGenerating: {
              ...categoryGeneratingRef.current,
              [selectedCategory]: stillGenerating,
            },
            categoryProgress: {
              ...categoryProgressRef.current,
              [selectedCategory]: progress,
            },
            items: currentItems,
            isGenerating: stillGenerating,
            progress,
          });
        });
    });
  };

  const handleSendToCanvas = () => {
    if (completedUrls.length === 0) return;
    const baseX = (node.x ?? node.position?.x ?? 0) + (node.width || 560) + 180;
    const baseY = (node.y ?? node.position?.y ?? 0) + 90;
    completedUrls.forEach((url, index) => {
      addNode(
        'input-image',
        baseX + (index % 3) * 220,
        baseY + Math.floor(index / 3) * 220,
        null,
        url,
      );
    });
  };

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
          <Boxes size={12} className="text-emerald-500" />
          <span>元素批量出图</span>
        </div>
        <span className="text-[10px] text-zinc-500">
          {generatedItems.length > 0 ? `${generatedItems.length} 项` : '未开始'}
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

        {hasUpstreamInput ? (
          <div className="rounded border border-dashed border-zinc-300 px-2 py-2 text-[10px] text-zinc-500">
            当前 JSON 来自上游节点，输入框已自动隐藏。
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <label className="text-[10px] text-zinc-500">输入 JSON</label>
            <textarea
              value={resolvedInput}
              onChange={(e) => updateNodeSettings(node.id, { inputText: e.target.value })}
              placeholder="输入或粘贴 characters / scenes / props 结构的 JSON"
              className={`min-h-24 w-full resize-y rounded border p-2 text-xs outline-none ${
                theme === 'dark'
                  ? 'border-zinc-700 bg-zinc-800 text-zinc-200 placeholder-zinc-500'
                  : 'border-zinc-300 bg-white text-zinc-800 placeholder-zinc-400'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            />
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          {CATEGORY_ORDER.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => updateNodeSettings(node.id, { selectedCategory: category })}
              className={`rounded border px-2 py-2 text-xs transition-colors ${
                category === selectedCategory
                  ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                  : theme === 'dark'
                    ? 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            >
              {`${getAssetCategoryLabel(category)} (${parsedDocument.itemsByCategory[category].length})`}
            </button>
          ))}
        </div>

        {parsedDocument.error ? (
          <div className="rounded border border-amber-200 bg-amber-50 px-2 py-2 text-[10px] text-amber-700">
            {`解析 JSON 失败：${parsedDocument.error}`}
          </div>
        ) : null}

        <div
          className={`rounded border px-3 py-2 text-[10px] ${
            theme === 'dark'
              ? 'border-zinc-700 bg-zinc-800/60 text-zinc-400'
              : 'border-zinc-200 bg-white text-zinc-500'
          }`}
        >
          {`当前分类共有 ${selectedItems.length} 项。点击一次会并发提交当前分类的全部生图任务。`}
        </div>

        {selectedItems.length > 0 && generatedItems.length === 0 ? (
          <div className="grid grid-cols-2 gap-2">
            {selectedItems.slice(0, 8).map((item, index) => (
              <div
                key={`${selectedCategory}-pending-${item.name}-${index}`}
                className={`rounded border p-2 ${
                  theme === 'dark'
                    ? 'border-zinc-700 bg-zinc-800/60 text-zinc-200'
                    : 'border-zinc-200 bg-white text-zinc-800'
                }`}
              >
                <div className="text-[11px] font-semibold">{item.name || `项目 ${index + 1}`}</div>
                <div className="mt-1 line-clamp-3 text-[10px] leading-4 text-zinc-500">
                  {item.prompt}
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {generatedItems.length > 0 ? (
          <div className="grid grid-cols-2 gap-2">
            {generatedItems.map((item, index) => (
              <div
                key={`${selectedCategory}-${item.name}-${index}`}
                className={`rounded border p-2 ${
                  theme === 'dark'
                    ? 'border-zinc-700 bg-zinc-800/60 text-zinc-200'
                    : 'border-zinc-200 bg-white text-zinc-800'
                }`}
              >
                <div className="text-[11px] font-semibold">{item.name || `项目 ${index + 1}`}</div>
                <div className="mt-1 line-clamp-3 text-[10px] leading-4 text-zinc-500">
                  {item.prompt}
                </div>
                <div className="mt-2 rounded bg-zinc-900/5 px-2 py-1 text-[10px] text-zinc-500">
                  状态：
                  {item.status === 'generating'
                    ? '生成中'
                    : item.status === 'completed'
                      ? '已完成'
                      : item.status === 'failed'
                        ? '失败'
                        : '待生成'}
                </div>
                <div className="mt-2 aspect-square overflow-hidden rounded bg-zinc-900/5">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-full w-full cursor-pointer object-cover"
                      onMouseDown={(e) => e.stopPropagation()}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setLightboxItem({
                          id: item.taskId || `${node.id}-${index}`,
                          url: item.imageUrl,
                          type: 'image',
                        });
                        setLightboxOpen(true);
                      }}
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[10px] text-zinc-400">
                      {item.status === 'generating'
                        ? '生成中'
                        : item.status === 'failed'
                          ? '失败'
                          : '待生成'}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <div className="flex shrink-0 flex-col gap-2 border-t px-3 py-2">
        <div className="flex items-center gap-2">
          <button
            className={`flex-1 rounded py-2 text-xs font-medium transition-colors ${
              categoryGenerating[selectedCategory]
                ? 'cursor-not-allowed bg-zinc-400 text-white'
                : 'bg-emerald-600 text-white hover:bg-emerald-500'
            }`}
            disabled={categoryGenerating[selectedCategory]}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => handleGenerate(false)}
          >
            <span className="inline-flex items-center gap-1.5">
              <Play size={12} />
              {categoryGenerating[selectedCategory]
                ? '批量生成中...'
                : `生成全部${getAssetCategoryLabel(selectedCategory)}`}
            </span>
          </button>
          <button
            className={`rounded border px-3 py-2 text-xs font-medium transition-colors ${
              hasRetryTargets
                ? theme === 'dark'
                  ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                  : 'border-zinc-300 text-zinc-700 hover:bg-zinc-200'
                : 'cursor-not-allowed border-zinc-200 text-zinc-400'
            }`}
            disabled={!hasRetryTargets}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => handleGenerate(true)}
            title="重试失败项"
          >
            <RefreshCw size={12} />
          </button>
        </div>

        <button
          className={`w-full rounded py-2 text-xs font-medium transition-colors ${
            completedUrls.length === 0
              ? 'cursor-not-allowed bg-zinc-200 text-zinc-400'
              : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
          }`}
          disabled={completedUrls.length === 0}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={handleSendToCanvas}
        >
          {`批量发送到画布（${completedUrls.length}）`}
        </button>

        <div className="text-[10px] text-zinc-500">
          {generatedItems.length > 0
            ? `当前分类已完成 ${completedUrls.length} 项，进度 ${categoryProgress[selectedCategory] || 0}%`
            : '切换分类不会再覆盖上一类结果。'}
        </div>
        {node.settings?.error ? (
          <div className="text-[10px] text-red-500">{node.settings.error}</div>
        ) : null}
      </div>
    </div>
  );
};
