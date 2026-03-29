import type {
  AssetSplitterCategory,
  AssetSplitterItem,
  AssetSplitterStyle,
} from '../types/nodeTypes';

type ParsedAssetDocument = {
  itemsByCategory: Record<AssetSplitterCategory, AssetSplitterItem[]>;
  style: AssetSplitterStyle | null;
  error: string | null;
};

const CATEGORY_LABELS: Record<AssetSplitterCategory, string> = {
  characters: '\u89d2\u8272',
  scenes: '\u573a\u666f',
  props: '\u9053\u5177',
};

const normalizeText = (text: string) =>
  text
    .replace(/^\s*```(?:json)?/i, '')
    .replace(/```\s*$/i, '')
    .trim();

const asString = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

const asStringArray = (value: unknown) =>
  Array.isArray(value) ? value.map((item) => asString(item)).filter(Boolean) : [];

const formatAssetText = (
  category: AssetSplitterCategory,
  item: {
    name: string;
    aliases: string[];
    description: string;
    prompt: string;
  },
  style: AssetSplitterStyle | null,
) => item.prompt.trim();

const buildItems = (
  category: AssetSplitterCategory,
  rawItems: unknown,
  style: AssetSplitterStyle | null,
): AssetSplitterItem[] => {
  if (!Array.isArray(rawItems)) return [];

  return rawItems
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null;
      const record = entry as Record<string, unknown>;
      const item = {
        category,
        name: asString(record.name),
        aliases: asStringArray(record.aliases),
        description: asString(record.description),
        prompt: asString(record.prompt),
      };

      return {
        ...item,
        text: formatAssetText(category, item, style),
      } satisfies AssetSplitterItem;
    })
    .filter(Boolean) as AssetSplitterItem[];
};

export const parseAssetDocument = (text: string): ParsedAssetDocument => {
  const normalized = normalizeText(text);
  if (!normalized) {
    return {
      itemsByCategory: { characters: [], scenes: [], props: [] },
      style: null,
      error: null,
    };
  }

  try {
    const parsed = JSON.parse(normalized) as Record<string, unknown>;
    const style =
      parsed.style && typeof parsed.style === 'object'
        ? {
            artStyle: asString((parsed.style as Record<string, unknown>).artStyle),
            colorPalette: asString((parsed.style as Record<string, unknown>).colorPalette),
            timeSetting: asString((parsed.style as Record<string, unknown>).timeSetting),
          }
        : null;

    return {
      itemsByCategory: {
        characters: buildItems('characters', parsed.characters, style),
        scenes: buildItems('scenes', parsed.scenes, style),
        props: buildItems('props', parsed.props, style),
      },
      style,
      error: null,
    };
  } catch (error) {
    return {
      itemsByCategory: { characters: [], scenes: [], props: [] },
      style: null,
      error: error instanceof Error ? error.message : 'Invalid JSON',
    };
  }
};

export const getAssetCategoryLabel = (category: AssetSplitterCategory) => CATEGORY_LABELS[category];
