import { FileOutput, SplitSquareVertical } from 'lucide-react';
import type {
  GraphConnection,
  GraphNode,
  GraphNodeByType,
} from '../../../../domains/types/graphTypes';
import type { IntelligentEpisodeSettings } from '../../../types';
import {
  DEFAULT_INTELLIGENT_EPISODE_SYSTEM_MESSAGE,
  DEFAULT_INTELLIGENT_EPISODE_TEMPLATE,
} from '../../../../domains/prompts/intelligentEpisodePrompt';
import { requestGrsaiChat } from '../../../../services/ai/grsaiChatClient';
import { requestTextModel } from '../../../../services/ai/textModelRequest';
import type { ApiConfig } from '../../../../stores/apiConfigStore';

type IntelligentEpisodeNodeProps = {
  node: GraphNodeByType<'intelligent-episode'>;
  theme: string;
  apiConfigs: ApiConfig[];
  apiConfigsMap: Map<string, ApiConfig>;
  updateNodeSettings: (nodeId: string, updates: Partial<IntelligentEpisodeSettings>) => void;
  getConnectedTextNodes: (nodeId: string) => string[];
  getInputConnections?: (nodeId: string, inputType?: string) => GraphConnection[];
  getOutputConnections?: (nodeId: string) => GraphConnection[];
  getConnectedSourceNodeByType?: (nodeId: string, types: string | string[]) => GraphNode | null;
  setSettingsOpen: (value: boolean) => void;
};

const DEFAULT_TEMPLATE = DEFAULT_INTELLIGENT_EPISODE_TEMPLATE;

const DEFAULT_SYSTEM_MESSAGE = DEFAULT_INTELLIGENT_EPISODE_SYSTEM_MESSAGE;

const splitThinkBlock = (text: string) => {
  if (!text) {
    return { thinkingText: '', cleanedOutput: '' };
  }

  const thinkMatches = [...text.matchAll(/<think>([\s\S]*?)<\/think>/gi)];
  const thinkingText = thinkMatches
    .map((match) => (typeof match[1] === 'string' ? match[1].trim() : ''))
    .filter(Boolean)
    .join('\n\n');
  const cleanedOutput = text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

  return { thinkingText, cleanedOutput };
};

export const IntelligentEpisodeNode = ({
  node,
  theme,
  apiConfigs,
  apiConfigsMap,
  updateNodeSettings,
  getConnectedTextNodes,
  getInputConnections,
  getOutputConnections,
  getConnectedSourceNodeByType,
  setSettingsOpen,
}: IntelligentEpisodeNodeProps) => {
  const upstreamTexts = getConnectedTextNodes(node.id);
  const inputConnections = getInputConnections ? getInputConnections(node.id) : [];
  const outputConnections = getOutputConnections ? getOutputConnections(node.id) : [];
  const apiNode = getConnectedSourceNodeByType
    ? (getConnectedSourceNodeByType(node.id, ['grsai-chat', 'codeproxy-chat']) as
        | GraphNodeByType<'grsai-chat'>
        | GraphNodeByType<'codeproxy-chat'>
        | null)
    : null;
  const hasUpstreamInput = inputConnections.length > 0;
  const hasDownstreamOutput = outputConnections.length > 0;
  const hasApiNode = Boolean(apiNode);
  const resolvedInput =
    upstreamTexts.length > 0 ? upstreamTexts.join('\n\n') : node.settings?.inputText || '';
  const selectedModel =
    !hasApiNode &&
    (node.settings?.model || apiConfigs.find((config) => config.type === 'Chat')?.id || '');

  const handleGenerate = async () => {
    if (!resolvedInput.trim()) {
      alert(
        '\u8bf7\u5148\u8fde\u63a5\u6587\u5b57\u8282\u70b9\uff0c\u6216\u76f4\u63a5\u8f93\u5165\u6587\u672c',
      );
      return;
    }

    if (!hasApiNode && !selectedModel) {
      alert('\u8bf7\u5148\u9009\u62e9\u804a\u5929\u6a21\u578b');
      return;
    }

    updateNodeSettings(node.id, {
      isProcessing: true,
      error: null,
      inputText: resolvedInput,
    });

    try {
      const promptTemplate = (node.settings?.promptTemplate || DEFAULT_TEMPLATE).trim();
      const userPrompt = promptTemplate.includes('{{input}}')
        ? promptTemplate.replace(/\{\{input\}\}/g, resolvedInput)
        : `${promptTemplate}\n\n${resolvedInput}`;
      let outputText = '';

      if (apiNode?.type === 'grsai-chat') {
        const baseUrl = (apiNode.settings?.baseUrl || '/api/chat/messages').replace(/\/+$/, '');
        const model = (apiNode.settings?.model || 'gemini-3.1-pro').trim();

        outputText = await requestGrsaiChat(baseUrl, '', {
          model,
          stream: false,
          messages: [
            { role: 'system', content: 'You are a helpful assistant.' },
            { role: 'user', content: userPrompt },
          ],
        });
      } else if (apiNode?.type === 'codeproxy-chat') {
        const config = apiConfigsMap.get(selectedModel as string);
        outputText = await requestTextModel({
          config,
          selectedModelId: String(selectedModel || apiNode.settings?.model || ''),
          messages: [
            { role: 'system', content: DEFAULT_SYSTEM_MESSAGE },
            { role: 'user', content: userPrompt },
          ],
        });
      } else {
        const config = apiConfigsMap.get(selectedModel as string);
        outputText = await requestTextModel({
          config,
          selectedModelId: String(selectedModel || ''),
          messages: [
            { role: 'system', content: DEFAULT_SYSTEM_MESSAGE },
            { role: 'user', content: userPrompt },
          ],
        });
      }

      const { thinkingText, cleanedOutput } = splitThinkBlock(outputText);

      if (!cleanedOutput) {
        throw new Error('\u6a21\u578b\u6ca1\u6709\u8fd4\u56de\u6709\u6548\u6587\u672c');
      }

      updateNodeSettings(node.id, {
        outputText: cleanedOutput,
        thinkingText,
        thinkingHidden: true,
        isProcessing: false,
        error: null,
        lastProcessed: Date.now(),
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '\u5904\u7406\u5931\u8d25';
      updateNodeSettings(node.id, {
        isProcessing: false,
        error: errorMessage,
      });
    }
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
          <SplitSquareVertical size={12} className="text-cyan-500" />
          <span>{'\u667a\u80fd\u5206\u96c6'}</span>
        </div>
        {node.settings?.lastProcessed ? (
          <span className="text-[10px] text-zinc-500">{'\u5df2\u751f\u6210'}</span>
        ) : null}
      </div>

      <div className="flex-1 flex flex-col gap-3 p-3 overflow-y-auto min-h-0">
        {hasApiNode ? (
          <div className="rounded border border-emerald-200 bg-emerald-50 px-2 py-2 text-[10px] text-emerald-700">
            {
              '\u5f53\u524d\u5df2\u63a5\u5165 GRSAI \u63a5\u53e3\u8282\u70b9\uff0c\u667a\u80fd\u5206\u96c6\u4f1a\u76f4\u63a5\u4f7f\u7528\u8be5\u63a5\u53e3\u914d\u7f6e\u3002'
            }
          </div>
        ) : (
          <div>
            <label className="text-[10px] mb-1 block text-zinc-500">
              {'\u804a\u5929\u6a21\u578b'}
            </label>
            <select
              value={selectedModel || ''}
              onChange={(e) => updateNodeSettings(node.id, { model: e.target.value })}
              className={`w-full px-2 py-1 rounded text-xs border ${
                theme === 'dark'
                  ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                  : 'bg-white border-zinc-300 text-zinc-800'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <option value="">{'\u9009\u62e9\u6a21\u578b'}</option>
              {apiConfigs
                .filter((config) => config.type === 'Chat')
                .map((config) => (
                  <option key={config.id} value={config.id}>
                    {config.provider || config.modelName || config.id}
                  </option>
                ))}
            </select>
          </div>
        )}

        {hasUpstreamInput ? (
          <div className="rounded border border-dashed border-zinc-300 px-2 py-2 text-[10px] text-zinc-500">
            {
              '\u5f53\u524d\u8f93\u5165\u6765\u81ea\u5df2\u8fde\u63a5\u7684\u6587\u5b57\u8282\u70b9\uff0c\u8f93\u5165\u6846\u5df2\u81ea\u52a8\u9690\u85cf\u3002'
            }
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <label className="text-[10px] text-zinc-500">{'\u8f93\u5165\u6587\u672c'}</label>
            <textarea
              value={resolvedInput}
              onChange={(e) => updateNodeSettings(node.id, { inputText: e.target.value })}
              placeholder={
                '\u8fde\u63a5\u4e0a\u6e38\u6587\u5b57\u8282\u70b9\uff0c\u6216\u76f4\u63a5\u5728\u8fd9\u91cc\u8f93\u5165\u6587\u672c'
              }
              className={`w-full min-h-24 resize-y outline-none text-xs p-2 rounded border ${
                theme === 'dark'
                  ? 'bg-zinc-800 border-zinc-700 text-zinc-200 placeholder-zinc-500'
                  : 'bg-white border-zinc-300 text-zinc-800 placeholder-zinc-400'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            />
          </div>
        )}

        <div className="flex flex-col gap-1">
          <label className="text-[10px] text-zinc-500">{'\u63d0\u793a\u8bcd\u5de5\u7a0b'}</label>
          <textarea
            value={node.settings?.promptTemplate || DEFAULT_TEMPLATE}
            onChange={(e) => updateNodeSettings(node.id, { promptTemplate: e.target.value })}
            placeholder={
              '\u5728\u8fd9\u91cc\u7f16\u5199\u4e2d\u95f4\u5c42\u63d0\u793a\u8bcd\uff0c\u4f7f\u7528 {{input}} \u5f15\u7528\u8f93\u5165\u6587\u672c'
            }
            className={`w-full min-h-32 resize-y outline-none text-xs p-2 rounded border ${
              theme === 'dark'
                ? 'bg-zinc-800 border-zinc-700 text-zinc-200 placeholder-zinc-500'
                : 'bg-white border-zinc-300 text-zinc-800 placeholder-zinc-400'
            }`}
            onMouseDown={(e) => e.stopPropagation()}
          />
        </div>

        {hasDownstreamOutput ? (
          <div className="rounded border border-dashed border-zinc-300 px-2 py-2 text-[10px] text-zinc-500">
            {
              '\u5f53\u524d\u8f93\u51fa\u5df2\u8fde\u63a5\u5230\u4e0b\u6e38\u8282\u70b9\uff0c\u8f93\u51fa\u533a\u5df2\u81ea\u52a8\u9690\u85cf\u3002'
            }
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <label className="text-[10px] text-zinc-500">{'\u8f93\u51fa\u6587\u672c'}</label>
            {node.settings?.thinkingText ? (
              <div className="mb-2 rounded border border-amber-200 bg-amber-50 px-2 py-2 text-[10px] text-amber-700">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span>{'\u68c0\u6d4b\u5230\u601d\u8003\u8fc7\u7a0b\uff08<think>\uff09'}</span>
                  <button
                    type="button"
                    className="rounded border border-amber-300 px-2 py-0.5 text-[10px] hover:bg-amber-100"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={() =>
                      updateNodeSettings(node.id, {
                        thinkingHidden: node.settings?.thinkingHidden === false,
                      })
                    }
                  >
                    {node.settings?.thinkingHidden === false
                      ? '\u9690\u85cf\u601d\u8003'
                      : '\u663e\u793a\u601d\u8003'}
                  </button>
                </div>
                {node.settings?.thinkingHidden === false ? (
                  <pre className="max-h-32 overflow-y-auto whitespace-pre-wrap break-words font-sans text-[10px] leading-5">
                    {node.settings.thinkingText}
                  </pre>
                ) : (
                  <div>
                    {
                      '\u6b63\u6587\u8f93\u51fa\u5df2\u81ea\u52a8\u5254\u9664 think \u5185\u5bb9\uff0c\u4e0d\u4f1a\u5f71\u54cd\u4e0b\u6e38\u8282\u70b9\u3002'
                    }
                  </div>
                )}
              </div>
            ) : null}
            <textarea
              value={node.settings?.outputText || ''}
              onChange={(e) => updateNodeSettings(node.id, { outputText: e.target.value })}
              placeholder={
                '\u5904\u7406\u7ed3\u679c\u4f1a\u8f93\u51fa\u5230\u8fd9\u91cc\uff0c\u5e76\u53ef\u7ee7\u7eed\u8fde\u63a5\u7ed9\u4e0b\u6e38\u8282\u70b9'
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
      </div>

      <div className="px-3 py-2 border-t shrink-0 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button
            className={`flex-1 py-2 rounded text-xs font-medium transition-colors ${
              node.settings?.isProcessing
                ? 'bg-zinc-400 cursor-not-allowed text-white'
                : 'bg-cyan-600 hover:bg-cyan-500 text-white'
            }`}
            disabled={node.settings?.isProcessing}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={handleGenerate}
          >
            {node.settings?.isProcessing ? '\u5904\u7406\u4e2d...' : '\u751f\u6210\u5206\u96c6'}
          </button>
          <button
            className={`px-3 py-2 rounded text-xs font-medium transition-colors border ${
              theme === 'dark'
                ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                : 'border-zinc-300 text-zinc-700 hover:bg-zinc-200'
            }`}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() =>
              updateNodeSettings(node.id, {
                outputText: '',
                thinkingText: '',
                thinkingHidden: true,
                error: null,
              })
            }
            title={'\u6e05\u7a7a\u8f93\u51fa'}
          >
            <FileOutput size={12} />
          </button>
        </div>
        {node.settings?.error ? (
          <div className="text-[10px] text-red-500">{node.settings.error}</div>
        ) : null}
      </div>
    </div>
  );
};
