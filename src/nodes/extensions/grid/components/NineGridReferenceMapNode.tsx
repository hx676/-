import { useEffect, useMemo } from 'react';
import { Link2, Sparkles } from 'lucide-react';
import type {
  GraphConnection,
  GraphNode,
  GraphNodeByType,
} from '../../../../domains/types/graphTypes';
import type {
  AssetBatchGenerateItem,
  AssetBatchGenerateSettings,
  AssetSplitterCategory,
  NineGridReferenceAsset,
  NineGridReferenceBeatSelection,
  NineGridReferenceMapSettings,
} from '../../../types';
import { parseAssetDocument } from '../../../../domains/text/assetSplitter';
import { resolveNineGridPlan } from '../../../../domains/text/nineGridGenerate';
import {
  autoMatchNineGridReferences,
  buildNineGridReferenceOutput,
  buildReferenceAssetMap,
  buildReferenceAssetsFromBatch,
  buildReferenceAssetsFromSplitter,
  buildReferenceSourceSignature,
  ensureReferenceSelections,
} from '../../../../domains/text/nineGridReferenceMap';

type NineGridReferenceMapNodeProps = {
  node: GraphNodeByType<'nine-grid-reference-map'>;
  theme: string;
  updateNodeSettings: (nodeId: string, updates: Partial<NineGridReferenceMapSettings>) => void;
  getConnectedTextNodes: (nodeId: string) => string[];
  getInputConnections?: (nodeId: string, inputType?: string) => GraphConnection[];
  getNodeById?: (nodeId: string) => GraphNode | null;
};

const CATEGORY_ORDER: AssetSplitterCategory[] = ['characters', 'scenes', 'props'];
const CATEGORY_LABEL: Record<AssetSplitterCategory, string> = {
  characters: '角色',
  scenes: '场景',
  props: '道具',
};

const clampIndex = (value: number, maxLength: number) => {
  if (maxLength <= 0) return 0;
  if (value < 0) return 0;
  if (value >= maxLength) return maxLength - 1;
  return value;
};

const collectReferenceAssets = (sourceNodes: GraphNode[]) => {
  const batchAssets: Record<AssetSplitterCategory, NineGridReferenceAsset[]> = {
    characters: [],
    scenes: [],
    props: [],
  };
  let splitterJson = '';

  sourceNodes.forEach((sourceNode) => {
    if (sourceNode.type === 'asset-batch-generate') {
      const settings = (sourceNode.settings as AssetBatchGenerateSettings | undefined) || {};
      const categoryItems = settings.categoryItems || {};

      CATEGORY_ORDER.forEach((category) => {
        const items = (categoryItems[category] || []) as AssetBatchGenerateItem[];
        if (items.length > 0) {
          batchAssets[category].push(
            ...buildReferenceAssetsFromBatch(category, items, sourceNode.id),
          );
        }
      });
      return;
    }

    if (sourceNode.type === 'asset-splitter') {
      splitterJson = sourceNode.settings?.inputText || splitterJson;
      return;
    }

    if (sourceNode.type === 'element-extract') {
      splitterJson = sourceNode.settings?.outputText || splitterJson;
    }
  });

  const parsed = parseAssetDocument(splitterJson);
  const splitterAssets = {
    characters: buildReferenceAssetsFromSplitter('characters', parsed.itemsByCategory.characters),
    scenes: buildReferenceAssetsFromSplitter('scenes', parsed.itemsByCategory.scenes),
    props: buildReferenceAssetsFromSplitter('props', parsed.itemsByCategory.props),
  };

  return buildReferenceAssetMap({
    characters: [...splitterAssets.characters, ...batchAssets.characters],
    scenes: [...splitterAssets.scenes, ...batchAssets.scenes],
    props: [...splitterAssets.props, ...batchAssets.props],
  });
};

const mappingsToSignature = (mappings: NineGridReferenceBeatSelection[] | undefined) =>
  JSON.stringify(mappings || []);

export const NineGridReferenceMapNode = ({
  node,
  theme,
  updateNodeSettings,
  getConnectedTextNodes,
  getInputConnections,
  getNodeById,
}: NineGridReferenceMapNodeProps) => {
  const upstreamTexts = getConnectedTextNodes(node.id);
  const inputConnections = getInputConnections ? getInputConnections(node.id) : [];

  const sourceNodes = useMemo(() => {
    if (!getNodeById) return [];
    const byId = new Map<string, GraphNode>();

    inputConnections.forEach((connection) => {
      const sourceNode = getNodeById(connection.from);
      if (sourceNode) {
        byId.set(sourceNode.id, sourceNode);
      }
    });

    return Array.from(byId.values()).sort((a, b) => a.id.localeCompare(b.id));
  }, [getNodeById, inputConnections]);

  const splitterNode = sourceNodes.find(
    (sourceNode) => sourceNode.type === 'nine-grid-splitter',
  ) as GraphNodeByType<'nine-grid-splitter'> | undefined;

  const hasUpstreamInput = Boolean(splitterNode) || upstreamTexts.length > 0;
  const resolvedInput =
    splitterNode?.settings?.inputText ||
    (upstreamTexts.length > 0 ? upstreamTexts.join('\n\n') : node.settings?.inputText || '');

  const selectedGridIndex = splitterNode?.settings?.selectedGridIndex || 0;
  const { plan, error } = useMemo(
    () => resolveNineGridPlan(resolvedInput, selectedGridIndex),
    [resolvedInput, selectedGridIndex],
  );

  const assetsByCategory = useMemo(() => collectReferenceAssets(sourceNodes), [sourceNodes]);
  const beatContentOverrides = node.settings?.beatContentOverrides || {};
  const effectivePlan = useMemo(() => {
    if (!plan) return null;
    return {
      ...plan,
      beats: plan.beats.map((beat) => {
        const override = String(beatContentOverrides[beat.slotNumber] || '').trim();
        if (!override) return beat;
        return {
          ...beat,
          content: override,
          text: override,
        };
      }),
    };
  }, [beatContentOverrides, plan]);
  const sourceSignature = useMemo(
    () => buildReferenceSourceSignature(effectivePlan, assetsByCategory),
    [assetsByCategory, effectivePlan],
  );

  const selectedBeatIndex = clampIndex(
    node.settings?.selectedBeatIndex || 0,
    effectivePlan?.beats.length || 0,
  );

  const currentMappings = useMemo(
    () =>
      effectivePlan
        ? ensureReferenceSelections(effectivePlan, node.settings?.mappings, assetsByCategory)
        : [],
    [assetsByCategory, effectivePlan, node.settings?.mappings],
  );
  const currentMappingsSignature = useMemo(
    () => mappingsToSignature(currentMappings),
    [currentMappings],
  );
  const storedMappingsSignature = useMemo(
    () => mappingsToSignature(node.settings?.mappings),
    [node.settings?.mappings],
  );

  const selectedBeat = effectivePlan?.beats[selectedBeatIndex] || null;
  const selectedBeatText = selectedBeat
    ? String(beatContentOverrides[selectedBeat.slotNumber] || selectedBeat.content || '')
    : '';
  const selectedBeatMapping =
    currentMappings.find((item) => item.slotNumber === selectedBeat?.slotNumber) || null;

  const outputText = useMemo(
    () =>
      effectivePlan
        ? JSON.stringify(
            buildNineGridReferenceOutput(effectivePlan, currentMappings, assetsByCategory),
            null,
            2,
          )
        : '',
    [assetsByCategory, currentMappings, effectivePlan],
  );

  useEffect(() => {
    if (!effectivePlan) {
      const needsReset =
        (node.settings?.outputText || '') !== '' ||
        (node.settings?.totalBeats || 0) !== 0 ||
        (node.settings?.sourceSignature || 'empty') !== 'empty' ||
        storedMappingsSignature !== '[]' ||
        Object.keys(beatContentOverrides).length > 0;

      if (needsReset) {
        updateNodeSettings(node.id, {
          mappings: [],
          beatContentOverrides: {},
          outputText: '',
          totalBeats: 0,
          sourceSignature: 'empty',
        });
      }
      return;
    }

    const sourceChanged = node.settings?.sourceSignature !== sourceSignature;
    const nextMappings = sourceChanged
      ? autoMatchNineGridReferences(effectivePlan, assetsByCategory)
      : currentMappings;
    const nextMappingsSignature = mappingsToSignature(nextMappings);
    const nextOutputText = JSON.stringify(
      buildNineGridReferenceOutput(effectivePlan, nextMappings, assetsByCategory),
      null,
      2,
    );

    const updates: Partial<NineGridReferenceMapSettings> = {};

    if (storedMappingsSignature !== nextMappingsSignature) {
      updates.mappings = nextMappings;
    }
    if (sourceChanged) {
      updates.sourceSignature = sourceSignature;
      updates.lastMapped = Date.now();
    }
    if ((node.settings?.selectedBeatIndex || 0) !== selectedBeatIndex) {
      updates.selectedBeatIndex = selectedBeatIndex;
    }
    if ((node.settings?.totalBeats || 0) !== effectivePlan.beats.length) {
      updates.totalBeats = effectivePlan.beats.length;
    }
    if ((node.settings?.outputText || '') !== nextOutputText) {
      updates.outputText = nextOutputText;
    }

    if (Object.keys(updates).length > 0) {
      updateNodeSettings(node.id, updates);
    }
  }, [
    assetsByCategory,
    currentMappings,
    currentMappingsSignature,
    node.id,
    node.settings?.outputText,
    node.settings?.selectedBeatIndex,
    node.settings?.sourceSignature,
    node.settings?.totalBeats,
    beatContentOverrides,
    effectivePlan,
    selectedBeatIndex,
    sourceSignature,
    storedMappingsSignature,
    updateNodeSettings,
  ]);

  const updateBeatSelection = (category: AssetSplitterCategory, key: string) => {
    if (!selectedBeat || !effectivePlan) return;

    const nextMappings: NineGridReferenceBeatSelection[] = currentMappings.map((mapping) => {
      if (mapping.slotNumber !== selectedBeat.slotNumber) return mapping;
      const current = mapping[category] || [];
      const exists = current.includes(key);
      return {
        ...mapping,
        [category]: exists ? current.filter((item) => item !== key) : [...current, key],
      };
    });

    updateNodeSettings(node.id, {
      mappings: nextMappings,
      outputText: JSON.stringify(
        buildNineGridReferenceOutput(effectivePlan, nextMappings, assetsByCategory),
        null,
        2,
      ),
      sourceSignature,
    });
  };

  const rerunAutoMatch = () => {
    if (!effectivePlan) return;
    const nextMappings = autoMatchNineGridReferences(effectivePlan, assetsByCategory);
    updateNodeSettings(node.id, {
      mappings: nextMappings,
      outputText: JSON.stringify(
        buildNineGridReferenceOutput(effectivePlan, nextMappings, assetsByCategory),
        null,
        2,
      ),
      sourceSignature,
      lastMapped: Date.now(),
    });
  };

  const updateSelectedBeatText = (value: string) => {
    if (!selectedBeat || !effectivePlan) return;

    const nextOverrides = {
      ...beatContentOverrides,
      [selectedBeat.slotNumber]: value,
    };
    const trimmedValue = value.trim();
    if (!trimmedValue) {
      delete nextOverrides[selectedBeat.slotNumber];
    }

    const nextPlan = {
      ...effectivePlan,
      beats: effectivePlan.beats.map((beat) => {
        if (beat.slotNumber !== selectedBeat.slotNumber) return beat;
        const content =
          trimmedValue ||
          plan?.beats.find((item) => item.slotNumber === beat.slotNumber)?.content ||
          '';
        return {
          ...beat,
          content,
          text: content,
        };
      }),
    };

    updateNodeSettings(node.id, {
      beatContentOverrides: nextOverrides,
      outputText: JSON.stringify(
        buildNineGridReferenceOutput(nextPlan, currentMappings, assetsByCategory),
        null,
        2,
      ),
    });
  };

  const countForBeat = (
    mapping: NineGridReferenceBeatSelection | null,
    category: AssetSplitterCategory,
  ) => mapping?.[category]?.length || 0;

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
          <Link2 size={12} className="text-sky-500" />
          <span>九宫格参考分配</span>
        </div>
        <span className="text-[10px] text-zinc-500">
          {plan ? `${plan.beats.length} 格` : '未就绪'}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
        {hasUpstreamInput ? (
          <div className="rounded border border-dashed border-zinc-300 px-2 py-2 text-[10px] text-zinc-500">
            当前文本来自九宫格拆解；元素来源可以同时接元素拆解、元素提取、元素批量出图节点。
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <label className="text-[10px] text-zinc-500">输入文本</label>
            <textarea
              value={resolvedInput}
              onChange={(e) => updateNodeSettings(node.id, { inputText: e.target.value })}
              placeholder="接入九宫格拆解，或直接粘贴单张九宫格文本"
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
          className={`rounded border px-3 py-2 text-[10px] ${
            theme === 'dark'
              ? 'border-zinc-700 bg-zinc-800/60 text-zinc-400'
              : 'border-zinc-200 bg-white text-zinc-500'
          }`}
        >
          <div>{`角色 ${assetsByCategory.characters.length} 项`}</div>
          <div>{`场景 ${assetsByCategory.scenes.length} 项`}</div>
          <div>{`道具 ${assetsByCategory.props.length} 项`}</div>
        </div>

        {error ? (
          <div className="rounded border border-amber-200 bg-amber-50 px-2 py-2 text-[10px] text-amber-700">
            {error}
          </div>
        ) : null}

        {effectivePlan ? (
          <>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={rerunAutoMatch}
                className="inline-flex items-center gap-1.5 rounded border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-medium text-sky-700 hover:bg-sky-100"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <Sparkles size={12} />
                重新自动匹配
              </button>
              <div className="text-[10px] text-zinc-500">
                自动按角色名、别名、场景名、道具名匹配；你可以继续逐格微调。
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {effectivePlan.beats.map((beat, index) => {
                const mapping =
                  currentMappings.find((item) => item.slotNumber === beat.slotNumber) || null;
                const active = index === selectedBeatIndex;
                return (
                  <button
                    key={`${effectivePlan.gridIndex}-${beat.slotNumber}`}
                    type="button"
                    onClick={() => updateNodeSettings(node.id, { selectedBeatIndex: index })}
                    className={`rounded border px-2 py-2 text-left transition-colors ${
                      active
                        ? 'border-sky-400 bg-sky-50 text-sky-700'
                        : theme === 'dark'
                          ? 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                    }`}
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <div className="text-[11px] font-semibold">{`格${beat.slotNumber}`}</div>
                    <div className="mt-1 line-clamp-2 text-[10px]">{beat.content}</div>
                    <div className="mt-2 text-[10px] text-zinc-400">
                      {`角${countForBeat(mapping, 'characters')} / 场${countForBeat(mapping, 'scenes')} / 道${countForBeat(mapping, 'props')}`}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        ) : null}

        {selectedBeat && selectedBeatMapping ? (
          <div className="flex flex-col gap-3">
            <div
              className={`rounded border px-3 py-3 ${
                theme === 'dark'
                  ? 'border-zinc-700 bg-zinc-800/60 text-zinc-200'
                  : 'border-zinc-200 bg-white text-zinc-800'
              }`}
            >
              <div className="text-sm font-semibold">{`格${selectedBeat.slotNumber}`}</div>
              <textarea
                value={selectedBeatText}
                onChange={(e) => updateSelectedBeatText(e.target.value)}
                placeholder={
                  '\u8fd9\u91cc\u53ef\u4ee5\u7f16\u8f91\u5f53\u524d\u683c\u7684\u63d0\u793a\u8bcd\uff0c\u4fee\u6539\u540e\u4f1a\u540c\u6b65\u4f20\u5230\u4e0b\u4e00\u4e2a\u8282\u70b9\u3002'
                }
                className={`mt-2 min-h-24 w-full resize-y rounded border p-2 text-[11px] leading-5 outline-none ${
                  theme === 'dark'
                    ? 'border-zinc-700 bg-zinc-800 text-zinc-200 placeholder-zinc-500'
                    : 'border-zinc-300 bg-white text-zinc-800 placeholder-zinc-400'
                }`}
                onMouseDown={(e) => e.stopPropagation()}
              />
            </div>

            {CATEGORY_ORDER.map((category) => {
              const assets = assetsByCategory[category];
              const selectedKeys = selectedBeatMapping[category] || [];
              return (
                <div
                  key={category}
                  className={`rounded border px-3 py-3 ${
                    theme === 'dark'
                      ? 'border-zinc-700 bg-zinc-800/60 text-zinc-200'
                      : 'border-zinc-200 bg-white text-zinc-800'
                  }`}
                >
                  <div className="text-xs font-semibold">{CATEGORY_LABEL[category]}</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {assets.length > 0 ? (
                      assets.map((asset) => {
                        const active = selectedKeys.includes(asset.key);
                        return (
                          <button
                            key={asset.key}
                            type="button"
                            onClick={() => updateBeatSelection(category, asset.key)}
                            className={`rounded border px-2 py-1 text-[10px] transition-colors ${
                              active
                                ? 'border-sky-400 bg-sky-50 text-sky-700'
                                : theme === 'dark'
                                  ? 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                                  : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                            }`}
                            onMouseDown={(e) => e.stopPropagation()}
                            title={asset.prompt}
                          >
                            {asset.imageUrl ? `${asset.name} [图]` : asset.name}
                          </button>
                        );
                      })
                    ) : (
                      <div className="text-[10px] text-zinc-400">当前没有可用项目</div>
                    )}
                  </div>
                </div>
              );
            })}

            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-zinc-500">当前输出</label>
              <textarea
                value={outputText}
                readOnly
                className={`min-h-28 w-full resize-y rounded border p-2 text-xs outline-none ${
                  theme === 'dark'
                    ? 'border-zinc-700 bg-zinc-800 text-zinc-200'
                    : 'border-zinc-300 bg-white text-zinc-800'
                }`}
                onMouseDown={(e) => e.stopPropagation()}
              />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
