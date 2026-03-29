import type {
  AssetBatchGenerateItem,
  AssetSplitterCategory,
  AssetSplitterItem,
  NineGridPlan,
  NineGridReferenceAsset,
  NineGridReferenceBeatSelection,
} from '../types/nodeTypes';

const normalize = (text: string) =>
  String(text || '')
    .toLowerCase()
    .replace(/\s+/g, '')
    .trim();

const makeAssetKey = (category: AssetSplitterCategory, name: string) => `${category}:${name}`;

export const buildReferenceAssetsFromSplitter = (
  category: AssetSplitterCategory,
  items: AssetSplitterItem[],
  sourceNodeId?: string,
): NineGridReferenceAsset[] =>
  items.map((item) => ({
    key: makeAssetKey(category, item.name),
    category,
    name: item.name,
    aliases: item.aliases || ([] as string[]),
    prompt: item.prompt || item.text || '',
    imageUrl: undefined as string | undefined,
    sourceNodeId,
  }));

export const buildReferenceAssetsFromBatch = (
  category: AssetSplitterCategory,
  items: AssetBatchGenerateItem[],
  sourceNodeId?: string,
): NineGridReferenceAsset[] =>
  items
    .filter((item) => item?.name)
    .map((item) => ({
      key: makeAssetKey(category, item.name),
      category,
      name: item.name,
      aliases: [] as string[],
      prompt: item.prompt || '',
      imageUrl: item.imageUrl || undefined,
      sourceNodeId,
    }));

const mergeAssetLists = (lists: NineGridReferenceAsset[][]) => {
  const byKey = new Map<string, NineGridReferenceAsset>();
  lists.flat().forEach((asset) => {
    const existing = byKey.get(asset.key);
    if (!existing) {
      byKey.set(asset.key, asset);
      return;
    }
    byKey.set(asset.key, {
      ...existing,
      aliases: Array.from(new Set([...(existing.aliases || []), ...(asset.aliases || [])])).sort((a, b) =>
        a.localeCompare(b),
      ),
      prompt: existing.prompt || asset.prompt,
      imageUrl: existing.imageUrl || asset.imageUrl,
      sourceNodeId: existing.sourceNodeId || asset.sourceNodeId,
    });
  });
  return Array.from(byKey.values()).sort((a, b) => a.key.localeCompare(b.key));
};

export const buildReferenceAssetMap = (input: {
  characters?: NineGridReferenceAsset[];
  scenes?: NineGridReferenceAsset[];
  props?: NineGridReferenceAsset[];
}) => ({
  characters: mergeAssetLists([input.characters || []]),
  scenes: mergeAssetLists([input.scenes || []]),
  props: mergeAssetLists([input.props || []]),
});

const matchesAsset = (beatText: string, asset: NineGridReferenceAsset) => {
  const haystack = normalize(beatText);
  if (!haystack) return false;
  const needles = [asset.name, ...(asset.aliases || [])]
    .map((item) => normalize(item))
    .filter((item) => item.length >= 2);
  return needles.some((needle) => haystack.includes(needle));
};

export const autoMatchNineGridReferences = (
  plan: NineGridPlan,
  assetsByCategory: Record<AssetSplitterCategory, NineGridReferenceAsset[]>,
): NineGridReferenceBeatSelection[] =>
  plan.beats.map((beat) => {
    const sourceText = `${beat.title || ''} ${beat.content || ''} ${beat.text || ''}`.trim();
    return {
      slotNumber: beat.slotNumber,
      characters: assetsByCategory.characters.filter((asset) => matchesAsset(sourceText, asset)).map((asset) => asset.key),
      scenes: assetsByCategory.scenes.filter((asset) => matchesAsset(sourceText, asset)).map((asset) => asset.key),
      props: assetsByCategory.props.filter((asset) => matchesAsset(sourceText, asset)).map((asset) => asset.key),
    };
  });

export const ensureReferenceSelections = (
  plan: NineGridPlan,
  existing: NineGridReferenceBeatSelection[] | undefined,
  assetsByCategory: Record<AssetSplitterCategory, NineGridReferenceAsset[]>,
) => {
  if (!existing || existing.length === 0) {
    return autoMatchNineGridReferences(plan, assetsByCategory);
  }

  return plan.beats.map((beat) => {
    const found = existing.find((item) => item.slotNumber === beat.slotNumber);
    return (
      found || {
        slotNumber: beat.slotNumber,
        characters: [],
        scenes: [],
        props: [],
      }
    );
  });
};

const assetSummary = (keys: string[], assets: NineGridReferenceAsset[]) =>
  keys
    .map((key) => assets.find((asset) => asset.key === key))
    .filter(Boolean)
    .map((asset) => ({
      key: asset!.key,
      name: asset!.name,
      prompt: asset!.prompt,
      imageUrl: asset!.imageUrl || '',
    }));

export const buildNineGridReferenceOutput = (
  plan: NineGridPlan,
  selections: NineGridReferenceBeatSelection[],
  assetsByCategory: Record<AssetSplitterCategory, NineGridReferenceAsset[]>,
) => {
  const shots = plan.beats.map((beat) => {
    const selection = selections.find((item) => item.slotNumber === beat.slotNumber) || {
      slotNumber: beat.slotNumber,
      characters: [],
      scenes: [],
      props: [],
    };

    const characters = assetSummary(selection.characters, assetsByCategory.characters);
    const scenes = assetSummary(selection.scenes, assetsByCategory.scenes);
    const props = assetSummary(selection.props, assetsByCategory.props);
    const referenceImageUrls = Array.from(
      new Set(
        [...characters, ...scenes, ...props]
          .map((item) => item.imageUrl)
          .filter(Boolean),
      ),
    );

    return {
      slotNumber: beat.slotNumber,
      title: beat.title,
      content: beat.content,
      text: beat.text,
      references: {
        characters,
        scenes,
        props,
      },
      referenceImageUrls,
    };
  });

  return {
    gridIndex: plan.gridIndex,
    episodeId: plan.episodeId,
    title: plan.title,
    description: plan.description,
    scenes: plan.scenes,
    shots,
  };
};

export const buildReferenceSourceSignature = (
  plan: NineGridPlan | null,
  assetsByCategory: Record<AssetSplitterCategory, NineGridReferenceAsset[]>,
) => {
  if (!plan) return 'empty';
  return JSON.stringify({
    gridIndex: plan.gridIndex,
    title: plan.title,
    beatCount: plan.beats.length,
    assets: {
      characters: assetsByCategory.characters.map((item) => `${item.key}:${item.imageUrl || ''}`),
      scenes: assetsByCategory.scenes.map((item) => `${item.key}:${item.imageUrl || ''}`),
      props: assetsByCategory.props.map((item) => `${item.key}:${item.imageUrl || ''}`),
    },
  });
};
