import { useEffect, useMemo } from 'react';
import { CopyPlus, SplitSquareVertical } from 'lucide-react';
import type { GraphConnection, GraphNodeByType } from '../../domains/types/graphTypes';
import type { EpisodeSplitterSettings } from '../types';
import { parseEpisodeDocument } from '../../domains/text/episodeSplitter';

type EpisodeSplitterNodeProps = {
  node: GraphNodeByType<'episode-splitter'>;
  theme: string;
  updateNodeSettings: (nodeId: string, updates: Partial<EpisodeSplitterSettings>) => void;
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

export const EpisodeSplitterNode = ({
  node,
  theme,
  updateNodeSettings,
  getConnectedTextNodes,
  getInputConnections,
  addNode,
}: EpisodeSplitterNodeProps) => {
  const upstreamTexts = getConnectedTextNodes(node.id);
  const inputConnections = getInputConnections ? getInputConnections(node.id) : [];
  const hasUpstreamInput = inputConnections.length > 0;
  const resolvedInput =
    upstreamTexts.length > 0 ? upstreamTexts.join('\n\n') : node.settings?.inputText || '';

  const parsedDocument = useMemo(() => parseEpisodeDocument(resolvedInput), [resolvedInput]);
  const episodes = parsedDocument.episodes;
  const selectedEpisodeIndex = clampIndex(
    node.settings?.selectedEpisodeIndex || 0,
    episodes.length,
  );
  const selectedEpisode = episodes[selectedEpisodeIndex] || null;
  const selectedOutput = selectedEpisode?.text || '';
  const declaredEpisodes = parsedDocument.declaredEpisodes;

  useEffect(() => {
    const updates: Partial<EpisodeSplitterSettings> = {};
    if ((node.settings?.selectedEpisodeIndex || 0) !== selectedEpisodeIndex) {
      updates.selectedEpisodeIndex = selectedEpisodeIndex;
    }
    if ((node.settings?.outputText || '') !== selectedOutput) {
      updates.outputText = selectedOutput;
    }
    if ((node.settings?.totalEpisodes || 0) !== episodes.length) {
      updates.totalEpisodes = episodes.length;
    }
    if (Object.keys(updates).length > 0) {
      updateNodeSettings(node.id, updates);
    }
  }, [
    episodes.length,
    node.id,
    node.settings?.outputText,
    node.settings?.selectedEpisodeIndex,
    node.settings?.totalEpisodes,
    selectedEpisodeIndex,
    selectedOutput,
    updateNodeSettings,
  ]);

  const createEpisodeTextNode = (episodeIndex: number) => {
    const episode = episodes[episodeIndex];
    if (!episode) return;
    const baseX = (node.x ?? node.position?.x ?? 0) + (node.width || 480) + 160;
    const baseY = (node.y ?? node.position?.y ?? 0) + 80 + episodeIndex * 220;
    addNode('text-node', baseX, baseY, undefined, episode.text);
  };

  const handleSplitAllEpisodes = () => {
    episodes.forEach((_, index) => createEpisodeTextNode(index));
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
          <SplitSquareVertical size={12} className="text-sky-500" />
          <span>{'\u5206\u96c6\u62c6\u89e3'}</span>
        </div>
        <span className="text-[10px] text-zinc-500">
          {episodes.length > 0 ? `${episodes.length} \u96c6` : '\u672a\u89e3\u6790'}
        </span>
      </div>

      <div className="flex-1 flex flex-col gap-3 p-3 overflow-y-auto min-h-0">
        {hasUpstreamInput ? (
          <div className="rounded border border-dashed border-zinc-300 px-2 py-2 text-[10px] text-zinc-500">
            {
              '\u5f53\u524d\u5185\u5bb9\u6765\u81ea\u5df2\u8fde\u63a5\u7684\u6587\u5b57\u8282\u70b9\uff0c\u8f93\u5165\u6846\u5df2\u81ea\u52a8\u9690\u85cf\u3002'
            }
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <label className="text-[10px] text-zinc-500">{'\u8f93\u5165\u6587\u672c'}</label>
            <textarea
              value={resolvedInput}
              onChange={(e) => updateNodeSettings(node.id, { inputText: e.target.value })}
              placeholder={
                '\u8f93\u5165\u6216\u7c98\u8d34\u667a\u80fd\u5206\u96c6/\u5267\u672c\u8282\u62cd\u7684\u8f93\u51fa\u6587\u672c'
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
          <div>{`\u5df2\u89e3\u6790 ${episodes.length} \u96c6`}</div>
          {declaredEpisodes !== null ? (
            <div>{`\u58f0\u660e\u603b\u96c6\u6570 ${declaredEpisodes}`}</div>
          ) : null}
          {declaredEpisodes !== null && declaredEpisodes !== episodes.length ? (
            <div className="text-amber-500">
              {
                '\u58f0\u660e\u96c6\u6570\u4e0e\u5b9e\u9645\u89e3\u6790\u7ed3\u679c\u4e0d\u4e00\u81f4'
              }
            </div>
          ) : null}
        </div>

        {resolvedInput.trim() && episodes.length === 0 ? (
          <div className="rounded border border-amber-200 bg-amber-50 px-2 py-2 text-[10px] text-amber-700">
            {
              '\u672a\u627e\u5230 `## \u7b2cN\u96c6 \u00b7 \u6807\u9898` \u8fd9\u79cd\u7ed3\u6784\uff0c\u6682\u65f6\u65e0\u6cd5\u62c6\u89e3\u3002'
            }
          </div>
        ) : null}

        {episodes.length > 0 ? (
          <>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => createEpisodeTextNode(selectedEpisodeIndex)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-medium text-sky-700 hover:bg-sky-100"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <CopyPlus size={12} />
                {'\u5f53\u524d\u96c6\u53d1\u9001\u5230\u753b\u5e03'}
              </button>
              <button
                type="button"
                onClick={handleSplitAllEpisodes}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <SplitSquareVertical size={12} />
                {'\u62c6\u6210\u6bcf\u96c6\u6587\u5b57\u8282\u70b9'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {episodes.map((episode, index) => {
                const isActive = index === selectedEpisodeIndex;
                return (
                  <button
                    key={`${episode.episodeNumber}-${episode.title}`}
                    type="button"
                    onClick={() => updateNodeSettings(node.id, { selectedEpisodeIndex: index })}
                    className={`rounded border px-2 py-2 text-left transition-colors ${
                      isActive
                        ? 'border-sky-400 bg-sky-50 text-sky-700'
                        : theme === 'dark'
                          ? 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                    }`}
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <div className="text-[11px] font-semibold">{`第${episode.episodeNumber}集`}</div>
                    <div className="mt-1 line-clamp-2 text-[10px]">{episode.title}</div>
                  </button>
                );
              })}
            </div>
          </>
        ) : null}

        {selectedEpisode ? (
          <div className="flex flex-col gap-2">
            <div
              className={`rounded border px-3 py-3 ${
                theme === 'dark'
                  ? 'border-zinc-700 bg-zinc-800/60 text-zinc-200'
                  : 'border-zinc-200 bg-white text-zinc-800'
              }`}
            >
              <div className="text-sm font-semibold">{`第${selectedEpisode.episodeNumber}集 · ${selectedEpisode.title}`}</div>
              <div className="mt-2 text-xs leading-5 text-zinc-500">
                <span className="font-medium">{'\u5267\u60c5\u6982\u8981\uff1a'}</span>
                {selectedEpisode.summary}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {selectedEpisode.beats.map((beat) => (
                <div
                  key={`${selectedEpisode.episodeNumber}-${beat.beatNumber}`}
                  className={`rounded border px-3 py-2 ${
                    theme === 'dark'
                      ? 'border-zinc-700 bg-zinc-800/60 text-zinc-200'
                      : 'border-zinc-200 bg-white text-zinc-800'
                  }`}
                >
                  <div className="text-xs font-semibold">{`Beat ${beat.beatNumber}：${beat.title}`}</div>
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
        ) : null}
      </div>
    </div>
  );
};
