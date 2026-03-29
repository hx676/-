import { Boxes, FileOutput } from 'lucide-react';
import {
  DEFAULT_EXTRACT_ASSETS_SYSTEM_MESSAGE,
  DEFAULT_EXTRACT_ASSETS_TEMPLATE,
} from '../../domains/prompts/extractAssetsPrompt';
import type { GraphConnection, GraphNode, GraphNodeByType } from '../../domains/types/graphTypes';
import type { ElementExtractSettings } from '../types';
import { requestGrsaiChat } from '../../services/ai/grsaiChatClient';
import { runExtractionChat } from '../../api/extraction';
import { requestTextModel } from '../../services/ai/textModelRequest';
import type { ApiConfig } from '../../stores/apiConfigStore';

type ElementExtractNodeProps = {
  node: GraphNodeByType<'element-extract'>;
  theme: string;
  apiConfigs: ApiConfig[];
  apiConfigsMap: Map<string, ApiConfig>;
  updateNodeSettings: (nodeId: string, updates: Partial<ElementExtractSettings>) => void;
  getConnectedTextNodes: (nodeId: string) => string[];
  getInputConnections?: (nodeId: string, inputType?: string) => GraphConnection[];
  getOutputConnections?: (nodeId: string) => GraphConnection[];
  getConnectedSourceNodeByType?: (nodeId: string, types: string | string[]) => GraphNode | null;
  setSettingsOpen: (value: boolean) => void;
};

type ChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

const DEFAULT_TEMPLATE = DEFAULT_EXTRACT_ASSETS_TEMPLATE;
const DEFAULT_SYSTEM_MESSAGE = DEFAULT_EXTRACT_ASSETS_SYSTEM_MESSAGE;
const CONTINUE_JSON_PROMPT =
  '你上一条输出的 JSON 被截断了。请从中断处继续补全剩余内容，不要重复已经输出过的部分，不要解释，不要 markdown，不要代码块，只输出需要补上的 JSON 文本。';
const MAX_CONTINUATION_ATTEMPTS = 3;

const extractTextResponse = (data: any): string => {
  if (typeof data?.choices?.[0]?.message?.content === 'string')
    return data.choices[0].message.content;
  if (typeof data?.content === 'string') return data.content;
  if (typeof data?.text === 'string') return data.text;
  if (typeof data?.message === 'string') return data.message;
  if (typeof data?.message?.content === 'string') return data.message.content;
  if (typeof data?.result === 'string') return data.result;
  if (typeof data?.result?.content === 'string') return data.result.content;
  return '';
};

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

const stripCodeFences = (text: string) =>
  text
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();

const extractJsonCandidate = (text: string) => {
  const withoutThink = text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const withoutFences = stripCodeFences(withoutThink);
  const firstBrace = withoutFences.indexOf('{');
  const lastBrace = withoutFences.lastIndexOf('}');

  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return withoutFences.slice(firstBrace, lastBrace + 1).trim();
  }

  if (firstBrace >= 0) {
    return withoutFences.slice(firstBrace).trim();
  }

  return withoutFences;
};

const isCompleteJson = (text: string) => {
  const candidate = extractJsonCandidate(text);
  if (!candidate) return false;

  try {
    JSON.parse(candidate);
    return true;
  } catch {
    return false;
  }
};

const mergeContinuationText = (existing: string, addition: string) => {
  const base = existing || '';
  const next = addition.trim();

  if (!next) return base;
  if (!base) return next;

  const maxOverlap = Math.min(base.length, next.length, 200);
  for (let overlap = maxOverlap; overlap > 0; overlap -= 1) {
    if (base.slice(-overlap) === next.slice(0, overlap)) {
      return `${base}${next.slice(overlap)}`;
    }
  }

  return `${base}${next}`;
};

export const ElementExtractNode = ({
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
}: ElementExtractNodeProps) => {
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
      alert('请先连接文字节点，或直接输入文本');
      return;
    }

    if (!hasApiNode && !selectedModel) {
      alert('请先选择聊天模型');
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

      const requestMessages = async (messages: ChatMessage[]) => {
        if (apiNode?.type === 'grsai-chat') {
          const baseUrl = (apiNode.settings?.baseUrl || '/api/chat/messages').replace(/\/+$/, '');
          const model = (apiNode.settings?.model || 'gemini-3.1-pro').trim();

          return requestGrsaiChat(baseUrl, '', {
            model,
            stream: false,
            messages,
          });
        } else if (apiNode?.type === 'codeproxy-chat') {
          return runExtractionChat(
            String(apiNode.settings?.model || selectedModel || ''),
            messages,
          );
        }

        const config = apiConfigsMap.get(selectedModel as string);
        const text = await runExtractionChat(
          String(config?.modelName || config?.id || selectedModel),
          messages,
        );
        if (!text) {
          throw new Error('模型没有返回有效内容');
        }
        return text;
      };

      const baseMessages: ChatMessage[] = [
        { role: 'system', content: DEFAULT_SYSTEM_MESSAGE },
        { role: 'user', content: userPrompt },
      ];

      let outputText = await requestMessages(baseMessages);

      for (let attempt = 0; attempt < MAX_CONTINUATION_ATTEMPTS; attempt += 1) {
        if (isCompleteJson(outputText)) break;

        const continuation = await requestMessages([
          ...baseMessages,
          { role: 'assistant', content: outputText },
          { role: 'user', content: CONTINUE_JSON_PROMPT },
        ]);

        outputText = mergeContinuationText(outputText, continuation);
      }

      const { thinkingText, cleanedOutput } = splitThinkBlock(outputText);
      const finalOutput = extractJsonCandidate(cleanedOutput);

      if (!finalOutput) {
        throw new Error('模型没有返回有效文本');
      }

      if (!isCompleteJson(finalOutput)) {
        throw new Error('元素提取输出不完整，请缩短输入文本或分段提取后重试');
      }

      updateNodeSettings(node.id, {
        outputText: finalOutput,
        thinkingText,
        thinkingHidden: true,
        isProcessing: false,
        error: null,
        lastProcessed: Date.now(),
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '处理失败';
      updateNodeSettings(node.id, {
        isProcessing: false,
        error: errorMessage,
      });
    }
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
          <Boxes size={12} className="text-fuchsia-500" />
          <span>元素提取</span>
        </div>
        {node.settings?.lastProcessed ? (
          <span className="text-[10px] text-zinc-500">已生成</span>
        ) : null}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
        {hasApiNode ? (
          <div className="rounded border border-emerald-200 bg-emerald-50 px-2 py-2 text-[10px] text-emerald-700">
            当前已连接 GRSAI 接口节点，元素提取会直接使用该接口配置。
          </div>
        ) : (
          <div>
            <label className="mb-1 block text-[10px] text-zinc-500">聊天模型</label>
            <select
              value={selectedModel || ''}
              onChange={(e) => updateNodeSettings(node.id, { model: e.target.value })}
              className={`w-full rounded border px-2 py-1 text-xs ${
                theme === 'dark'
                  ? 'border-zinc-700 bg-zinc-800 text-zinc-200'
                  : 'border-zinc-300 bg-white text-zinc-800'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <option value="">选择模型</option>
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
            当前输入来自已连接的文字节点，输入框已自动隐藏。
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <label className="text-[10px] text-zinc-500">输入文本</label>
            <textarea
              value={resolvedInput}
              onChange={(e) => updateNodeSettings(node.id, { inputText: e.target.value })}
              placeholder="连接上游文字节点，或直接在这里输入文本"
              className={`min-h-24 w-full resize-y rounded border p-2 text-xs outline-none ${
                theme === 'dark'
                  ? 'border-zinc-700 bg-zinc-800 text-zinc-200 placeholder-zinc-500'
                  : 'border-zinc-300 bg-white text-zinc-800 placeholder-zinc-400'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            />
          </div>
        )}

        <div className="flex flex-col gap-1">
          <label className="text-[10px] text-zinc-500">提示词工程</label>
          <textarea
            value={node.settings?.promptTemplate || DEFAULT_TEMPLATE}
            onChange={(e) => updateNodeSettings(node.id, { promptTemplate: e.target.value })}
            placeholder="在这里编写中间层提示词，使用 {{input}} 引用输入文本"
            className={`min-h-32 w-full resize-y rounded border p-2 text-xs outline-none ${
              theme === 'dark'
                ? 'border-zinc-700 bg-zinc-800 text-zinc-200 placeholder-zinc-500'
                : 'border-zinc-300 bg-white text-zinc-800 placeholder-zinc-400'
            }`}
            onMouseDown={(e) => e.stopPropagation()}
          />
        </div>

        {hasDownstreamOutput ? (
          <div className="rounded border border-dashed border-zinc-300 px-2 py-2 text-[10px] text-zinc-500">
            当前输出已连接到下游节点，输出区已自动隐藏。
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <label className="text-[10px] text-zinc-500">输出文本</label>
            {node.settings?.thinkingText ? (
              <div className="mb-2 rounded border border-amber-200 bg-amber-50 px-2 py-2 text-[10px] text-amber-700">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span>检测到思考过程（&lt;think&gt;）</span>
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
                    {node.settings?.thinkingHidden === false ? '隐藏思考' : '显示思考'}
                  </button>
                </div>
                {node.settings?.thinkingHidden === false ? (
                  <pre className="max-h-32 overflow-y-auto whitespace-pre-wrap break-words font-sans text-[10px] leading-5">
                    {node.settings.thinkingText}
                  </pre>
                ) : (
                  <div>正文输出已自动剔除 think 内容，不会影响下游节点。</div>
                )}
              </div>
            ) : null}
            <textarea
              value={node.settings?.outputText || ''}
              onChange={(e) => updateNodeSettings(node.id, { outputText: e.target.value })}
              placeholder="处理结果会输出到这里，并可继续连接给下游节点"
              className={`min-h-28 w-full resize-y rounded border p-2 text-xs outline-none ${
                theme === 'dark'
                  ? 'border-zinc-700 bg-zinc-800 text-zinc-200 placeholder-zinc-500'
                  : 'border-zinc-300 bg-white text-zinc-800 placeholder-zinc-400'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            />
          </div>
        )}
      </div>

      <div className="flex shrink-0 flex-col gap-2 border-t px-3 py-2">
        <div className="flex items-center gap-2">
          <button
            className={`flex-1 rounded py-2 text-xs font-medium transition-colors ${
              node.settings?.isProcessing
                ? 'cursor-not-allowed bg-zinc-400 text-white'
                : 'bg-fuchsia-600 text-white hover:bg-fuchsia-500'
            }`}
            disabled={node.settings?.isProcessing}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={handleGenerate}
          >
            {node.settings?.isProcessing ? '处理中...' : '提取元素'}
          </button>
          <button
            className={`rounded border px-3 py-2 text-xs font-medium transition-colors ${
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
            title="清空输出"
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
