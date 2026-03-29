import { useEffect, useMemo } from 'react';
import { CopyPlus, SplitSquareVertical } from 'lucide-react';
import type { GraphConnection, GraphNodeByType } from '../../domains/types/graphTypes';
import type { AssetSplitterCategory, AssetSplitterItem, AssetSplitterSettings } from '../types';
import { getAssetCategoryLabel, parseAssetDocument } from '../../domains/text/assetSplitter';

type AssetSplitterNodeProps = {
  node: GraphNodeByType<'asset-splitter'>;
  theme: string;
  updateNodeSettings: (nodeId: string, updates: Partial<AssetSplitterSettings>) => void;
  getConnectedTextNodes: (nodeId: string) => string[];
  getInputConnections?: (nodeId: string, inputType?: string) => GraphConnection[];
  addNode: (
    type: 'text-node',
    worldX: number,
    worldY: number,
    sourceId?: string,
    initialContent?: string,
    initialDimensions?: { w: number; h: number } | null,
    targetId?: string,
    inputType?: string,
  ) => void;
};

const CATEGORY_ORDER: AssetSplitterCategory[] = ['characters', 'scenes', 'props'];

const clampIndex = (value: number, maxLength: number) => {
  if (maxLength <= 0) return 0;
  if (value < 0) return 0;
  if (value >= maxLength) return maxLength - 1;
  return value;
};

export const AssetSplitterNode = ({
  node,
  theme,
  updateNodeSettings,
  getConnectedTextNodes,
  getInputConnections,
  addNode,
}: AssetSplitterNodeProps) => {
  const upstreamTexts = getConnectedTextNodes(node.id);
  const inputConnections = getInputConnections ? getInputConnections(node.id) : [];
  const hasUpstreamInput = inputConnections.length > 0;
  const resolvedInput =
    upstreamTexts.length > 0 ? upstreamTexts.join('\n\n') : node.settings?.inputText || '';

  const parsedDocument = useMemo(() => parseAssetDocument(resolvedInput), [resolvedInput]);
  const selectedCategory = node.settings?.selectedCategory || 'characters';
  const selectedItems = parsedDocument.itemsByCategory[selectedCategory] || [];
  const selectedItemIndex = clampIndex(node.settings?.selectedItemIndex || 0, selectedItems.length);
  const selectedItem = selectedItems[selectedItemIndex] || null;
  const selectedOutput = selectedItem?.text || '';
  const totalItems = CATEGORY_ORDER.reduce(
    (sum, category) => sum + parsedDocument.itemsByCategory[category].length,
    0,
  );

  useEffect(() => {
    const updates: Partial<AssetSplitterSettings> = {};
    if ((node.settings?.inputText || '') !== resolvedInput) {
      updates.inputText = resolvedInput;
    }
    if ((node.settings?.selectedItemIndex || 0) !== selectedItemIndex) {
      updates.selectedItemIndex = selectedItemIndex;
    }
    if ((node.settings?.outputText || '') !== selectedOutput) {
      updates.outputText = selectedOutput;
    }
    if ((node.settings?.totalItems || 0) !== totalItems) {
      updates.totalItems = totalItems;
    }
    if (Object.keys(updates).length > 0) {
      updateNodeSettings(node.id, updates);
    }
  }, [
    node.id,
    node.settings?.outputText,
    node.settings?.selectedItemIndex,
    node.settings?.totalItems,
    selectedItemIndex,
    selectedOutput,
    totalItems,
    updateNodeSettings,
  ]);

  const createTextNodeForItem = (item: AssetSplitterItem, itemIndex: number) => {
    const baseX = (node.x ?? node.position?.x ?? 0) + (node.width || 520) + 160;
    const baseY = (node.y ?? node.position?.y ?? 0) + 90 + itemIndex * 220;
    addNode('text-node', baseX, baseY, undefined, item.text);
  };

  const handleSplitCurrentCategory = () => {
    selectedItems.forEach((item, index) => createTextNodeForItem(item, index));
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col transition-colors pointer-events-auto ${
        theme === 'dark' ? 'bg-zinc-900/80' : 'bg-zinc-100'
      }`}
    >
      <div
        className={`flex items-center justify-between px-3 py-2 border-b text-xs font-semibold shrink-0 ${
          theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <SplitSquareVertical size={12} className="text-violet-500" />
          <span>{'\u5143\u7d20\u62c6\u89e3'}</span>
        </div>
        <span className="text-[10px] text-zinc-500">
          {totalItems > 0 ? `${totalItems} \u9879` : '\u672a\u89e3\u6790'}
        </span>
      </div>

      <div className="flex-1 flex flex-col gap-3 p-3 overflow-y-auto min-h-0">
        {hasUpstreamInput ? (
          <div className="rounded border border-dashed border-zinc-300 px-2 py-2 text-[10px] text-zinc-500">
            {
              '\u5f53\u524d JSON \u6765\u81ea\u5df2\u8fde\u63a5\u7684\u6587\u5b57\u8282\u70b9\uff0c\u8f93\u5165\u6846\u5df2\u81ea\u52a8\u9690\u85cf\u3002'
            }
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <label className="text-[10px] text-zinc-500">{'\u8f93\u5165 JSON'}</label>
            <textarea
              value={resolvedInput}
              onChange={(e) => updateNodeSettings(node.id, { inputText: e.target.value })}
              placeholder={
                '\u8f93\u5165\u6216\u7c98\u8d34 characters / scenes / props \u7ed3\u6784\u7684 JSON'
              }
              className={`w-full min-h-28 resize-y outline-none text-xs p-2 rounded border ${
                theme === 'dark'
                  ? 'bg-zinc-800 border-zinc-700 text-zinc-200 placeholder-zinc-500'
                  : 'bg-white border-zinc-300 text-zinc-800 placeholder-zinc-400'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            />
          </div>
        )}

        <div
          className={`rounded border px-2 py-2 text-[10px] ${
            theme === 'dark'
              ? 'border-zinc-700 bg-zinc-800/60 text-zinc-400'
              : 'border-zinc-200 bg-white text-zinc-500'
          }`}
        >
          <div>{`\u89d2\u8272 ${parsedDocument.itemsByCategory.characters.length} \u9879`}</div>
          <div>{`\u573a\u666f ${parsedDocument.itemsByCategory.scenes.length} \u9879`}</div>
          <div>{`\u9053\u5177 ${parsedDocument.itemsByCategory.props.length} \u9879`}</div>
        </div>

        {parsedDocument.error ? (
          <div className="rounded border border-amber-200 bg-amber-50 px-2 py-2 text-[10px] text-amber-700">
            {`\u89e3\u6790 JSON \u5931\u8d25\uff1a${parsedDocument.error}`}
          </div>
        ) : null}

        {parsedDocument.style ? (
          <div
            className={`rounded border px-3 py-2 ${
              theme === 'dark'
                ? 'border-zinc-700 bg-zinc-800/60 text-zinc-300'
                : 'border-zinc-200 bg-white text-zinc-700'
            }`}
          >
            <div className="text-[11px] font-semibold">{'\u5168\u5c40\u98ce\u683c'}</div>
            {parsedDocument.style.artStyle ? (
              <div className="mt-1 text-[10px] text-zinc-500">{`\u753b\u98ce\uff1a${parsedDocument.style.artStyle}`}</div>
            ) : null}
            {parsedDocument.style.colorPalette ? (
              <div className="text-[10px] text-zinc-500">{`\u8272\u5f69\uff1a${parsedDocument.style.colorPalette}`}</div>
            ) : null}
            {parsedDocument.style.timeSetting ? (
              <div className="text-[10px] text-zinc-500">{`\u65f6\u4ee3\uff1a${parsedDocument.style.timeSetting}`}</div>
            ) : null}
          </div>
        ) : null}

        <div className="grid grid-cols-3 gap-2">
          {CATEGORY_ORDER.map((category) => {
            const isActive = category === selectedCategory;
            const count = parsedDocument.itemsByCategory[category].length;
            return (
              <button
                key={category}
                type="button"
                onClick={() =>
                  updateNodeSettings(node.id, { selectedCategory: category, selectedItemIndex: 0 })
                }
                className={`rounded border px-2 py-2 text-xs transition-colors ${
                  isActive
                    ? 'border-violet-400 bg-violet-50 text-violet-700'
                    : theme === 'dark'
                      ? 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                }`}
                onMouseDown={(e) => e.stopPropagation()}
              >
                {`${getAssetCategoryLabel(category)} (${count})`}
              </button>
            );
          })}
        </div>

        {selectedItems.length > 0 ? (
          <>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  selectedItem && createTextNodeForItem(selectedItem, selectedItemIndex)
                }
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded border border-violet-300 bg-violet-50 px-3 py-2 text-xs font-medium text-violet-700 hover:bg-violet-100"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <CopyPlus size={12} />
                {'\u5f53\u524d\u9879\u53d1\u9001\u5230\u753b\u5e03'}
              </button>
              <button
                type="button"
                onClick={handleSplitCurrentCategory}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <SplitSquareVertical size={12} />
                {`\u62c6\u51fa\u5168\u90e8${getAssetCategoryLabel(selectedCategory)}`}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {selectedItems.map((item, index) => {
                const isActive = index === selectedItemIndex;
                return (
                  <button
                    key={`${selectedCategory}-${item.name}-${index}`}
                    type="button"
                    onClick={() => updateNodeSettings(node.id, { selectedItemIndex: index })}
                    className={`rounded border px-2 py-2 text-left transition-colors ${
                      isActive
                        ? 'border-violet-400 bg-violet-50 text-violet-700'
                        : theme === 'dark'
                          ? 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                    }`}
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <div className="text-[11px] font-semibold">
                      {item.name || '\u672a\u547d\u540d'}
                    </div>
                    {item.aliases.length > 0 ? (
                      <div className="mt-1 line-clamp-2 text-[10px] text-zinc-500">
                        {item.aliases.join('\u3001')}
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </>
        ) : resolvedInput.trim() && !parsedDocument.error ? (
          <div className="rounded border border-amber-200 bg-amber-50 px-2 py-2 text-[10px] text-amber-700">
            {`\u5f53\u524d JSON \u4e2d\u6ca1\u6709\u53ef\u7528\u7684${getAssetCategoryLabel(selectedCategory)}\u6570\u7ec4`}
          </div>
        ) : null}

        {selectedItem ? (
          <div className="flex flex-col gap-2">
            <div
              className={`rounded border px-3 py-3 ${
                theme === 'dark'
                  ? 'border-zinc-700 bg-zinc-800/60 text-zinc-200'
                  : 'border-zinc-200 bg-white text-zinc-800'
              }`}
            >
              <div className="text-sm font-semibold">
                {`${getAssetCategoryLabel(selectedCategory)} · ${selectedItem.name || '\u672a\u547d\u540d'}`}
              </div>
              {selectedItem.aliases.length > 0 ? (
                <div className="mt-2 text-xs leading-5 text-zinc-500">
                  <span className="font-medium">{'\u522b\u540d\uff1a'}</span>
                  {selectedItem.aliases.join('\u3001')}
                </div>
              ) : null}
              {selectedItem.description ? (
                <div className="mt-2 text-xs leading-5 text-zinc-500">
                  <span className="font-medium">{'\u63cf\u8ff0\uff1a'}</span>
                  {selectedItem.description}
                </div>
              ) : null}
            </div>

            {selectedItem.prompt ? (
              <div className="flex flex-col gap-1">
                <label className="text-[10px] text-zinc-500">Prompt</label>
                <textarea
                  value={selectedItem.prompt}
                  readOnly
                  className={`w-full min-h-28 resize-y outline-none text-xs p-2 rounded border ${
                    theme === 'dark'
                      ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                      : 'bg-white border-zinc-300 text-zinc-800'
                  }`}
                  onMouseDown={(e) => e.stopPropagation()}
                />
              </div>
            ) : null}

            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-zinc-500">{'\u5f53\u524d\u8f93\u51fa'}</label>
              <textarea
                value={selectedOutput}
                readOnly
                className={`w-full min-h-28 resize-y outline-none text-xs p-2 rounded border ${
                  theme === 'dark'
                    ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                    : 'bg-white border-zinc-300 text-zinc-800'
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
