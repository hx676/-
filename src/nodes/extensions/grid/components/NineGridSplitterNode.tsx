import { useEffect, useMemo } from 'react';
import { CopyPlus, SplitSquareVertical } from 'lucide-react';
import type { GraphConnection, GraphNodeByType } from '../../../../domains/types/graphTypes';
import type { NineGridPlan, NineGridSplitterSettings } from '../../../types';
import { parseNineGridDocument } from '../../../../domains/text/nineGridSplitter';

type NineGridSplitterNodeProps = {
  node: GraphNodeByType<'nine-grid-splitter'>;
  theme: string;
  updateNodeSettings: (nodeId: string, updates: Partial<NineGridSplitterSettings>) => void;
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

const clampIndex = (value: number, maxLength: number) => {
  if (maxLength <= 0) return 0;
  if (value < 0) return 0;
  if (value >= maxLength) return maxLength - 1;
  return value;
};

export const NineGridSplitterNode = ({
  node,
  theme,
  updateNodeSettings,
  getConnectedTextNodes,
  getInputConnections,
  addNode,
}: NineGridSplitterNodeProps) => {
  const upstreamTexts = getConnectedTextNodes(node.id);
  const inputConnections = getInputConnections ? getInputConnections(node.id) : [];
  const hasUpstreamInput = inputConnections.length > 0;
  const resolvedInput =
    upstreamTexts.length > 0 ? upstreamTexts.join('\n\n') : node.settings?.inputText || '';

  const parsedDocument = useMemo(() => parseNineGridDocument(resolvedInput), [resolvedInput]);
  const plans = parsedDocument.plans;
  const selectedGridIndex = clampIndex(node.settings?.selectedGridIndex || 0, plans.length);
  const selectedPlan = plans[selectedGridIndex] || null;
  const selectedOutput = selectedPlan?.text || '';

  useEffect(() => {
    const updates: Partial<NineGridSplitterSettings> = {};
    if ((node.settings?.selectedGridIndex || 0) !== selectedGridIndex) {
      updates.selectedGridIndex = selectedGridIndex;
    }
    if ((node.settings?.outputText || '') !== selectedOutput) {
      updates.outputText = selectedOutput;
    }
    if ((node.settings?.totalGrids || 0) !== plans.length) {
      updates.totalGrids = plans.length;
    }
    if (Object.keys(updates).length > 0) {
      updateNodeSettings(node.id, updates);
    }
  }, [
    node.id,
    node.settings?.outputText,
    node.settings?.selectedGridIndex,
    node.settings?.totalGrids,
    plans.length,
    selectedGridIndex,
    selectedOutput,
    updateNodeSettings,
  ]);

  const createTextNodeForPlan = (plan: NineGridPlan) => {
    const worldX = (node.x ?? node.position?.x ?? 0) + (node.width || 540) + 160;
    const worldY = (node.y ?? node.position?.y ?? 0) + 90;
    addNode('text-node', worldX, worldY, undefined, plan.text);
  };

  const splitCurrentPlanBeats = () => {
    if (!selectedPlan) return;
    const baseX = (node.x ?? node.position?.x ?? 0) + (node.width || 540) + 180;
    const baseY = (node.y ?? node.position?.y ?? 0) + 80;
    selectedPlan.beats.forEach((beat, index) => {
      addNode('text-node', baseX, baseY + index * 165, undefined, beat.text);
    });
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
          <SplitSquareVertical size={12} className="text-fuchsia-500" />
          <span>{'\u4e5d\u5bab\u683c\u62c6\u89e3'}</span>
        </div>
        <span className="text-[10px] text-zinc-500">
          {plans.length > 0 ? `${plans.length} \u5f20` : '\u672a\u89e3\u6790'}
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
                '\u8f93\u5165\u6216\u7c98\u8d34 totalNineGrids / plan / beats \u7ed3\u6784\u7684 JSON'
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
          <div>{`\u58f0\u660e\u5f20\u6570 ${parsedDocument.totalNineGrids ?? 0}`}</div>
          <div>{`\u5b9e\u9645\u89e3\u6790 ${plans.length} \u5f20`}</div>
          {selectedPlan ? (
            <div>{`\u5f53\u524d\u5206\u955c ${selectedPlan.beats.length} \u683c`}</div>
          ) : null}
        </div>

        {parsedDocument.error ? (
          <div className="rounded border border-amber-200 bg-amber-50 px-2 py-2 text-[10px] text-amber-700">
            {`\u89e3\u6790 JSON \u5931\u8d25\uff1a${parsedDocument.error}`}
          </div>
        ) : null}

        {parsedDocument.reasoning ? (
          <div
            className={`rounded border px-3 py-2 ${
              theme === 'dark'
                ? 'border-zinc-700 bg-zinc-800/60 text-zinc-300'
                : 'border-zinc-200 bg-white text-zinc-700'
            }`}
          >
            <div className="text-[11px] font-semibold">{'\u62c6\u89e3\u7406\u7531'}</div>
            <div className="mt-1 text-[10px] leading-5 text-zinc-500">
              {parsedDocument.reasoning}
            </div>
          </div>
        ) : null}

        {plans.length > 0 ? (
          <>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => selectedPlan && createTextNodeForPlan(selectedPlan)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded border border-fuchsia-300 bg-fuchsia-50 px-3 py-2 text-xs font-medium text-fuchsia-700 hover:bg-fuchsia-100"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <CopyPlus size={12} />
                {'\u5f53\u524d\u4e5d\u5bab\u683c\u53d1\u9001\u5230\u753b\u5e03'}
              </button>
              <button
                type="button"
                onClick={splitCurrentPlanBeats}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <SplitSquareVertical size={12} />
                {'\u62c6\u6210 9 \u4e2a\u6587\u5b57\u8282\u70b9'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {plans.map((plan, index) => {
                const isActive = index === selectedGridIndex;
                return (
                  <button
                    key={`${plan.gridIndex}-${plan.episodeId}-${plan.title}`}
                    type="button"
                    onClick={() => updateNodeSettings(node.id, { selectedGridIndex: index })}
                    className={`rounded border px-2 py-2 text-left transition-colors ${
                      isActive
                        ? 'border-fuchsia-400 bg-fuchsia-50 text-fuchsia-700'
                        : theme === 'dark'
                          ? 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                    }`}
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <div className="text-[11px] font-semibold">{`Grid ${plan.gridIndex}`}</div>
                    <div className="mt-1 line-clamp-2 text-[10px]">{plan.title}</div>
                  </button>
                );
              })}
            </div>
          </>
        ) : null}

        {selectedPlan ? (
          <div className="flex flex-col gap-2">
            <div
              className={`rounded border px-3 py-3 ${
                theme === 'dark'
                  ? 'border-zinc-700 bg-zinc-800/60 text-zinc-200'
                  : 'border-zinc-200 bg-white text-zinc-800'
              }`}
            >
              <div className="text-sm font-semibold">{`Grid ${selectedPlan.gridIndex} · ${selectedPlan.title}`}</div>
              <div className="mt-2 text-xs leading-5 text-zinc-500">
                <span className="font-medium">{'\u5267\u60c5\u6982\u8981\uff1a'}</span>
                {selectedPlan.description}
              </div>
              {selectedPlan.scenes.length > 0 ? (
                <div className="mt-2 text-xs leading-5 text-zinc-500">
                  <span className="font-medium">{'\u573a\u666f\uff1a'}</span>
                  {selectedPlan.scenes.join('\u3001')}
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-2">
              {selectedPlan.beats.map((beat) => (
                <div
                  key={`${selectedPlan.gridIndex}-${beat.slotNumber}`}
                  className={`rounded border px-3 py-2 ${
                    theme === 'dark'
                      ? 'border-zinc-700 bg-zinc-800/60 text-zinc-200'
                      : 'border-zinc-200 bg-white text-zinc-800'
                  }`}
                >
                  <div className="text-xs font-semibold">{`格${beat.slotNumber}${beat.title ? `：${beat.title}` : ''}`}</div>
                  <div className="mt-1 text-[11px] leading-5 text-zinc-500">{beat.content}</div>
                </div>
              ))}
            </div>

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
        ) : resolvedInput.trim() && !parsedDocument.error ? (
          <div className="rounded border border-amber-200 bg-amber-50 px-2 py-2 text-[10px] text-amber-700">
            {
              '\u5f53\u524d JSON \u4e2d\u6ca1\u6709 plan \u6570\u7ec4\uff0c\u6682\u65f6\u65e0\u6cd5\u62c6\u89e3\u4e5d\u5bab\u683c'
            }
          </div>
        ) : null}
      </div>
    </div>
  );
};
