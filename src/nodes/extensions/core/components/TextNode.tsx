import { useRef } from 'react';
import { FileText, Upload, X } from 'lucide-react';
import type { GraphNodeByType } from '../../../../domains/types/graphTypes';
import type { TextNodeSettings } from '../../../types';
import { importTextFromFile } from '../../../../services/files/textImport';

type TextNodeProps = {
  node: GraphNodeByType<'text-node'>;
  theme: string;
  updateNodeSettings: (nodeId: string, updates: Partial<TextNodeSettings>) => void;
};

export const TextNode = ({ node, theme, updateNodeSettings }: TextNodeProps) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleImportFile = async (file: File) => {
    updateNodeSettings(node.id, {
      importError: null,
    });

    try {
      const text = await importTextFromFile(file);
      updateNodeSettings(node.id, {
        text,
        importedFileName: file.name,
        importError: null,
        lastImportedAt: Date.now(),
      });
    } catch (error) {
      updateNodeSettings(node.id, {
        importError: error instanceof Error ? error.message : '文件导入失败',
      });
    }
  };

  return (
    <div
      className={`relative flex h-full w-full flex-col transition-colors pointer-events-auto ${
        theme === 'dark' ? 'bg-zinc-900/80' : 'bg-zinc-100'
      }`}
    >
      <div className="flex items-center justify-between border-b px-3 py-2 text-xs font-semibold">
        <div className="flex items-center gap-1.5">
          <FileText size={13} className="text-blue-500" />
          <span>文字节点</span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.md,.markdown,.json,.csv,.tsv,.yaml,.yml,.xml,.html,.htm,.js,.ts,.jsx,.tsx,.py,.java,.c,.cpp,.cs,.go,.rs,.php,.sql,.pdf,text/plain,application/pdf"
          className="hidden"
          onChange={async (e) => {
            const input = e.currentTarget;
            const file = input.files?.[0];
            if (file) {
              await handleImportFile(file);
            }
            input.value = '';
          }}
        />
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            fileInputRef.current?.click();
          }}
          className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] ${
            theme === 'dark'
              ? 'border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
              : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50'
          }`}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <Upload size={12} />
          <span>导入文件</span>
        </button>

        {node.settings?.importedFileName ? (
          <div
            className={`flex min-w-0 flex-1 items-center gap-1 rounded px-2 py-1 text-[11px] ${
              theme === 'dark' ? 'bg-zinc-800 text-zinc-300' : 'bg-zinc-50 text-zinc-600'
            }`}
          >
            <span className="truncate">{node.settings.importedFileName}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                updateNodeSettings(node.id, {
                  importedFileName: '',
                  importError: null,
                });
              }}
              className="ml-auto shrink-0"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <X size={12} />
            </button>
          </div>
        ) : (
          <div className="text-[10px] text-zinc-500">支持 txt / md / json / csv / pdf</div>
        )}
      </div>

      {node.settings?.importError ? (
        <div className="px-3 pt-2 text-[11px] text-red-500">{node.settings.importError}</div>
      ) : null}

      <div className="min-h-0 flex-1 p-3">
        <textarea
          data-node-type="text-node"
          data-node-id={node.id}
          value={node.settings?.text || ''}
          onChange={(e) => {
            updateNodeSettings(node.id, {
              text: e.target.value,
              importError: null,
            });
          }}
          placeholder="输入文字内容，或导入 txt / pdf 等文件..."
          className={`h-full w-full resize-none rounded border p-2 text-sm outline-none ${
            theme === 'dark'
              ? 'border-zinc-700 bg-zinc-800 text-zinc-200 placeholder-zinc-500'
              : 'border-zinc-300 bg-white text-zinc-800 placeholder-zinc-400'
          }`}
          onMouseDown={(e) => e.stopPropagation()}
        />
      </div>
    </div>
  );
};
