import { FileText } from 'lucide-react';
import { DEFAULT_EXTRACT_ASSETS_TEMPLATE } from '../../domains/prompts/extractAssetsPrompt';
import type { GraphConnection, GraphNode, GraphNodeByType } from '../../domains/types/graphTypes';
import type { NovelInputSettings } from '../types';
import { buildGraphConnection, buildGraphNode } from '../../domains/graph/graphAdapter';
import type { ApiConfig } from '../../stores/apiConfigStore';

type Updater<T> = T | ((prev: T) => T);

type NovelInputNodeProps = {
  node: GraphNodeByType<'novel-input'>;
  theme: string;
  updateNodeSettings: (nodeId: string, updates: Partial<NovelInputSettings>) => void;
  apiConfigs: ApiConfig[];
  setNodes: (updater: Updater<GraphNode[]>) => void;
  setConnections: (updater: Updater<GraphConnection[]>) => void;
};

export const NovelInputNode = ({
  node,
  theme,
  updateNodeSettings,
  apiConfigs,
  setNodes,
  setConnections,
}: NovelInputNodeProps) => {
  return (
    <div
      className={`relative w-full h-full flex flex-col transition-colors pointer-events-auto ${
        theme === 'dark' ? 'bg-zinc-900/80' : 'bg-zinc-100'
      }`}
    >
      <div className="flex items-center gap-1.5 px-3 py-2 border-b text-xs font-semibold shrink-0">
        <FileText size={12} className="text-blue-500" />
        <span>小说输入</span>
      </div>
      <div className="flex-1 flex flex-col gap-2 p-3 overflow-hidden min-h-0">
        <textarea
          value={node.settings?.content || ''}
          onChange={(e) => {
            const newValue = e.target.value;
            if (newValue.length <= 10000) {
              updateNodeSettings(node.id, { content: newValue });
            }
          }}
          placeholder="输入小说内容（最多10,000字）..."
          maxLength={10000}
          className={`w-full h-full resize-none outline-none text-sm p-2 rounded border ${
            theme === 'dark'
              ? 'bg-zinc-800 border-zinc-700 text-zinc-200 placeholder-zinc-500'
              : 'bg-white border-zinc-300 text-zinc-800 placeholder-zinc-400'
          }`}
          onMouseDown={(e) => e.stopPropagation()}
        />
        <div className="text-right text-[10px] text-zinc-500 shrink-0">
          {(node.settings?.content || '').length}/10,000
        </div>
      </div>
      <div className="flex items-center justify-between px-3 py-2 border-t shrink-0">
        <button
          className={`flex-1 px-3 py-2 rounded text-xs font-medium transition-colors ${
            theme === 'dark'
              ? 'bg-blue-600 hover:bg-blue-500 text-white'
              : 'bg-blue-500 hover:bg-blue-600 text-white'
          }`}
          onMouseDown={(e) => e.stopPropagation()}
          type="button"
          onClick={() => {
            if (!node.settings?.content || node.settings.content.trim().length === 0) {
              alert('请先输入小说内容');
              return;
            }
            // 创建提取角色和场景节点
            // node.x/node.y 本身就是 world 坐标，不应再 screenToWorld，否则会导致新节点“飞到”视野外
            const worldX = node.x + node.width + 100;
            const worldY = node.y + node.height / 2;
            const extractNodeId = `node-${crypto.randomUUID()}`;
            const extractNode = buildGraphNode({
              id: extractNodeId,
              type: 'extract-characters-scenes',
              x: worldX - 200,
              y: worldY - 200,
              width: 400,
              height: 500,
              settings: {
                model: apiConfigs.find((c) => c.type === 'Chat')?.id || '',
                content: node.settings.content,
                promptTemplate: DEFAULT_EXTRACT_ASSETS_TEMPLATE,
              },
            });
            setNodes((prev) => [...prev, extractNode]);
            // 创建连接
            setConnections((prev) => [
              ...prev,
              buildGraphConnection({
                id: `conn-${crypto.randomUUID()}`,
                from: node.id,
                to: extractNodeId,
              }),
            ]);

            // 自动触发提取（延迟100ms确保节点已渲染）
            setTimeout(() => {
              const extractButton = document.getElementById(`extract-button-${extractNodeId}`);
              if (extractButton) {
                extractButton.click();
              }
            }, 100);
          }}
        >
          提取角色和场景
        </button>
      </div>
    </div>
  );
};
