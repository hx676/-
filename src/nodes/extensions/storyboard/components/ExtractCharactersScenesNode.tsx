import { Wand2 } from 'lucide-react';
import {
  DEFAULT_EXTRACT_ASSETS_SYSTEM_MESSAGE,
  DEFAULT_EXTRACT_ASSETS_TEMPLATE,
} from '../../../../domains/prompts/extractAssetsPrompt';
import type { GraphNode, GraphNodeByType } from '../../../../domains/types/graphTypes';
import type { ExtractCharactersScenesSettings } from '../../../types';
import { runExtractionChat } from '../../../../api/extraction';
import type { ApiConfig } from '../../../../stores/apiConfigStore';

type ExtractCharactersScenesNodeProps = {
  node: GraphNodeByType<'extract-characters-scenes'>;
  theme: string;
  apiConfigs: ApiConfig[];
  apiConfigsMap: Map<string, ApiConfig>;
  updateNodeSettings: (nodeId: string, updates: Partial<ExtractCharactersScenesSettings>) => void;
  getConnectedSourceNodeByType: (nodeId: string, types: string | string[]) => GraphNode | null;
  generateFullWorkflow: (...args: unknown[]) => void;
};

type ExtractedEntity = {
  id?: string;
  name?: string;
  role?: string;
  description?: string;
};

type ExtractedResults = {
  characters: ExtractedEntity[];
  scenes: ExtractedEntity[];
  props: ExtractedEntity[];
  style?: Record<string, unknown> | null;
};

const EMPTY_RESULTS: ExtractedResults = {
  characters: [],
  scenes: [],
  props: [],
  style: null,
};

const ensureArray = (value: unknown): ExtractedEntity[] =>
  Array.isArray(value) ? (value as ExtractedEntity[]) : [];

const normalizeResults = (value: unknown): ExtractedResults => {
  if (!value || typeof value !== 'object') {
    return EMPTY_RESULTS;
  }

  const parsed = value as Record<string, unknown>;
  return {
    characters: ensureArray(parsed.characters),
    scenes: ensureArray(parsed.scenes),
    props: ensureArray(parsed.props),
    style:
      parsed.style && typeof parsed.style === 'object'
        ? (parsed.style as Record<string, unknown>)
        : null,
  };
};

const parseJsonContent = (content: string): ExtractedResults => {
  try {
    return normalizeResults(JSON.parse(content));
  } catch {
    const cleaned = content
      .replace(/```json\s*/gi, '')
      .replace(/```\s*/g, '')
      .replace(/[\r\n]/g, ' ')
      .replace(/,\s*}/g, '}')
      .replace(/,\s*]/g, ']')
      .trim();
    return normalizeResults(JSON.parse(cleaned));
  }
};

const getEntityName = (item: ExtractedEntity, fallback: string) => item.name || item.id || fallback;

export const ExtractCharactersScenesNode = ({
  node,
  theme,
  apiConfigs,
  apiConfigsMap,
  updateNodeSettings,
  getConnectedSourceNodeByType,
  generateFullWorkflow,
}: ExtractCharactersScenesNodeProps) => {
  const promptTemplate = node.settings?.promptTemplate || DEFAULT_EXTRACT_ASSETS_TEMPLATE;
  const analysisResults = normalizeResults(node.settings?.analysisResults);
  const totalExtracted =
    analysisResults.characters.length +
    analysisResults.scenes.length +
    analysisResults.props.length;

  const buildUserPrompt = (sourceText: string) =>
    promptTemplate.includes('{{input}}')
      ? promptTemplate.replace(/\{\{input\}\}/g, sourceText)
      : `${promptTemplate}\n\n${sourceText}`;

  const handleExtract = async () => {
    const novelNode = getConnectedSourceNodeByType(
      node.id,
      'novel-input',
    ) as GraphNodeByType<'novel-input'> | null;

    const novelContent = novelNode?.settings?.content || node.settings?.content || '';
    if (!novelContent.trim()) {
      alert('请先连接小说输入节点或输入小说内容');
      return;
    }

    const selectedModel =
      node.settings?.model || apiConfigs.find((config) => config.type === 'Chat')?.id || '';
    if (!selectedModel) {
      alert('请先选择分析模型');
      return;
    }

    updateNodeSettings(node.id, {
      isAnalyzing: true,
      progress: 0,
      lastAnalyzed: null,
      error: null,
    });

    let progress = 0;
    const progressInterval = window.setInterval(() => {
      progress += 10;
      if (progress >= 90) {
        window.clearInterval(progressInterval);
      }
      updateNodeSettings(node.id, { progress });
    }, 300);

    try {
      const config = apiConfigsMap.get(selectedModel);
      const content =
        (await runExtractionChat(config?.modelName || selectedModel, [
          {
            role: 'system',
            content: DEFAULT_EXTRACT_ASSETS_SYSTEM_MESSAGE,
          },
          {
            role: 'user',
            content: buildUserPrompt(novelContent),
          },
        ])) || '{}';
      const results = parseJsonContent(content);

      window.clearInterval(progressInterval);
      updateNodeSettings(node.id, {
        isAnalyzing: false,
        progress: 100,
        analysisResults: results,
        lastAnalyzed: crypto.randomUUID(),
        error: null,
      });

      window.setTimeout(() => {
        generateFullWorkflow(node.id, results);
      }, 500);
    } catch (error) {
      window.clearInterval(progressInterval);
      const message = error instanceof Error ? error.message : '未知错误';
      console.error('提取错误:', error);
      updateNodeSettings(node.id, {
        isAnalyzing: false,
        progress: 0,
        error: message,
      });
      alert(`提取失败: ${message}`);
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
          <Wand2 size={12} className="text-purple-500" />
          <span>提取角色和场景</span>
        </div>
        {totalExtracted > 0 && <span className="text-[10px] text-zinc-500">{totalExtracted}</span>}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
        <div>
          <label className="mb-1 block text-[10px] text-zinc-500">选择分析模型</label>
          <select
            value={node.settings?.model || ''}
            onChange={(event) => updateNodeSettings(node.id, { model: event.target.value })}
            className={`w-full rounded border px-2 py-1 text-xs ${
              theme === 'dark'
                ? 'border-zinc-700 bg-zinc-800 text-zinc-200'
                : 'border-zinc-300 bg-white text-zinc-800'
            }`}
            onMouseDown={(event) => event.stopPropagation()}
          >
            {apiConfigs
              .filter((config) => config.type === 'Chat')
              .map((config) => (
                <option key={config.id} value={config.id}>
                  {config.provider}
                </option>
              ))}
          </select>
        </div>

        {totalExtracted > 0 ? (
          <>
            {analysisResults.characters.length > 0 && (
              <div>
                <div className="mb-1 text-[10px] font-medium text-zinc-500">
                  角色 ({analysisResults.characters.length})
                </div>
                {analysisResults.characters.map((character, index) => (
                  <div
                    key={character.id || `${character.name || 'character'}-${index}`}
                    className={`mb-1 rounded p-2 ${
                      theme === 'dark' ? 'bg-zinc-800' : 'bg-zinc-50'
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          index === 0 ? 'bg-red-500' : index === 1 ? 'bg-purple-500' : 'bg-blue-500'
                        }`}
                      />
                      <span className="text-[11px]">
                        {getEntityName(character, `角色 ${index + 1}`)}
                        {character.role ? ` (${character.role})` : ''}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {analysisResults.scenes.length > 0 && (
              <div>
                <div className="mb-1 text-[10px] font-medium text-zinc-500">
                  场景 ({analysisResults.scenes.length})
                </div>
                {analysisResults.scenes.map((scene, index) => (
                  <div
                    key={scene.id || `${scene.name || 'scene'}-${index}`}
                    className={`mb-1 rounded p-2 ${
                      theme === 'dark' ? 'bg-zinc-800' : 'bg-zinc-50'
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-green-500" />
                      <span className="text-[11px]">
                        {getEntityName(scene, `场景 ${index + 1}`)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {analysisResults.props.length > 0 && (
              <div>
                <div className="mb-1 text-[10px] font-medium text-zinc-500">
                  道具 ({analysisResults.props.length})
                </div>
                {analysisResults.props.map((prop, index) => (
                  <div
                    key={prop.id || `${prop.name || 'prop'}-${index}`}
                    className={`mb-1 rounded p-2 ${
                      theme === 'dark' ? 'bg-zinc-800' : 'bg-zinc-50'
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                      <span className="text-[11px]">
                        {getEntityName(prop, `道具 ${index + 1}`)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-[11px] text-zinc-500">
            <Wand2 size={24} className="text-zinc-400" />
            <span>点击“提取角色和场景”开始分析</span>
          </div>
        )}
      </div>

      <div className="shrink-0 border-t px-3 py-2">
        {node.settings?.isAnalyzing && (
          <div className="mb-2">
            <div className="mb-1 text-[10px] text-zinc-500">正在分析小说内容...</div>
            <div
              className={`h-1.5 w-full overflow-hidden rounded-full ${
                theme === 'dark' ? 'bg-zinc-800' : 'bg-zinc-200'
              }`}
            >
              <div
                className="h-full bg-blue-500 transition-all duration-300"
                style={{ width: `${node.settings?.progress || 0}%` }}
              />
            </div>
            <div className="mt-1 text-[10px] text-zinc-500">
              {node.settings?.progress || 0}% 完成
            </div>
          </div>
        )}

        <button
          id={`extract-button-${node.id}`}
          className={`w-full rounded py-2 text-xs font-medium transition-colors ${
            node.settings?.isAnalyzing
              ? 'cursor-not-allowed bg-zinc-400 text-white'
              : theme === 'dark'
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-500 hover:to-indigo-500'
                : 'bg-blue-600 text-white hover:bg-blue-500'
          }`}
          disabled={node.settings?.isAnalyzing}
          onMouseDown={(event) => event.stopPropagation()}
          onClick={handleExtract}
        >
          {node.settings?.isAnalyzing
            ? '分析中...'
            : node.settings?.lastAnalyzed
              ? '重新提取'
              : '提取角色和场景'}
        </button>
        {node.settings?.error && (
          <div className="mt-2 text-[10px] text-red-500">{node.settings.error}</div>
        )}
      </div>
    </div>
  );
};
