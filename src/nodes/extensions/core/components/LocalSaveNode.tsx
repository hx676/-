import { Download, FolderOpen, Save, Video } from 'lucide-react';
import type { GraphNodeByType } from '../../../../domains/types/graphTypes';
import type { LocalSaveSettings } from '../../../types';

type LocalSaveNodeProps = {
  node: GraphNodeByType<'local-save'>;
  theme: string;
  updateNodeSettings: (nodeId: string, updates: Partial<LocalSaveSettings>) => void;
  savedFolderHistory: string[];
  connectedImages: string[];
  isVideoUrl: (url?: string) => boolean;
  addFolderToHistory: (folder: string) => void;
};

const inferExtension = (url: string, isVideo: boolean) => {
  if (isVideo) return 'mp4';
  const mimeMatch = url.match(/data:image\/([a-zA-Z0-9+.-]+);/i);
  if (mimeMatch?.[1]) {
    const ext = mimeMatch[1].toLowerCase();
    if (ext === 'jpeg') return 'jpg';
    return ext;
  }
  const pathname = url.split('?')[0];
  const match = pathname.match(/\.([a-zA-Z0-9]{2,5})$/);
  if (match?.[1]) return match[1].toLowerCase();
  return isVideo ? 'mp4' : 'png';
};

const downloadAsset = async (url: string, filename: string) => {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

export const LocalSaveNode = ({
  node,
  theme,
  updateNodeSettings,
  savedFolderHistory,
  connectedImages,
  isVideoUrl,
  addFolderToHistory,
}: LocalSaveNodeProps) => {
  return (
    <div className="flex flex-col h-full pointer-events-auto">
      <div
        className={`flex items-center justify-between px-3 py-2 border-b text-xs font-semibold ${theme === 'dark' ? 'border-zinc-800 text-zinc-200' : 'border-zinc-200 text-zinc-700'}`}
      >
        <div className="flex items-center gap-1.5">
          <FolderOpen size={13} className="text-green-500" />
          <span>下载到本地</span>
        </div>
        <div className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400">
          <div className="w-1.5 h-1.5 rounded-full bg-blue-400" />
          浏览器下载
        </div>
      </div>
      <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
        <div className="space-y-2">
          <label
            className={`text-[10px] font-medium ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-600'}`}
          >
            子文件夹标签（可选，仅作命名参考）
          </label>
          <div className="relative">
            <input
              type="text"
              value={node.settings?.subfolder || ''}
              onChange={(e) => updateNodeSettings(node.id, { subfolder: e.target.value })}
              placeholder="例如: project1/images"
              className={`w-full px-2 py-1.5 text-xs rounded border outline-none ${theme === 'dark' ? 'bg-zinc-800 border-zinc-700 text-zinc-200' : 'bg-white border-zinc-300 text-zinc-800'}`}
              onMouseDown={(e) => e.stopPropagation()}
              list={`folder-history-${node.id}`}
            />
            {savedFolderHistory.length > 0 && (
              <datalist id={`folder-history-${node.id}`}>
                {savedFolderHistory.map((folder, idx) => (
                  <option key={idx} value={folder} />
                ))}
              </datalist>
            )}
          </div>
          {savedFolderHistory.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {savedFolderHistory.slice(0, 5).map((folder, idx) => (
                <button
                  key={idx}
                  className={`px-1.5 py-0.5 text-[9px] rounded transition-colors ${theme === 'dark' ? 'bg-zinc-700 text-zinc-300 hover:bg-zinc-600' : 'bg-zinc-200 text-zinc-700 hover:bg-zinc-300'} ${node.settings?.subfolder === folder ? 'ring-1 ring-green-500' : ''}`}
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={() => updateNodeSettings(node.id, { subfolder: folder })}
                  title={folder}
                >
                  {folder.length > 12 ? folder.slice(0, 12) + '...' : folder}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id={`auto-save-${node.id}`}
            checked={node.settings?.autoSave || false}
            onChange={(e) => updateNodeSettings(node.id, { autoSave: e.target.checked })}
            className="w-3.5 h-3.5 rounded"
            onMouseDown={(e) => e.stopPropagation()}
          />
          <label
            htmlFor={`auto-save-${node.id}`}
            className={`text-[10px] ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-600'}`}
          >
            有新输入时自动下载
          </label>
        </div>
        <div
          className={`text-[10px] p-2 rounded ${theme === 'dark' ? 'bg-zinc-800 text-zinc-400' : 'bg-zinc-100 text-zinc-600'}`}
        >
          该节点已切换为标准浏览器下载模式，不再依赖本地连接器。
        </div>
        {connectedImages.length > 0 && (
          <div
            className={`p-2 rounded border ${theme === 'dark' ? 'bg-zinc-800/50 border-zinc-700' : 'bg-zinc-50 border-zinc-200'}`}
          >
            <div
              className={`text-[10px] font-medium mb-1.5 ${theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'}`}
            >
              待下载文件 ({connectedImages.length})
            </div>
            <div className="flex flex-wrap gap-1">
              {connectedImages.slice(0, 6).map((img, idx) => {
                const video = isVideoUrl(img);
                return video ? (
                  <div
                    key={idx}
                    className={`w-8 h-8 rounded flex items-center justify-center ${theme === 'dark' ? 'bg-zinc-700' : 'bg-zinc-300'}`}
                  >
                    <Video size={14} className="text-blue-400" />
                  </div>
                ) : (
                  <img key={idx} src={img} className="w-8 h-8 rounded object-cover" />
                );
              })}
              {connectedImages.length > 6 && (
                <div
                  className={`w-8 h-8 rounded flex items-center justify-center text-[10px] ${theme === 'dark' ? 'bg-zinc-700 text-zinc-400' : 'bg-zinc-200 text-zinc-600'}`}
                >
                  +{connectedImages.length - 6}
                </div>
              )}
            </div>
          </div>
        )}
        {node.settings?.lastSaved && (
          <div className={`text-[10px] ${theme === 'dark' ? 'text-green-400' : 'text-green-600'}`}>
            ✓ 上次下载: {new Date(node.settings.lastSaved).toLocaleTimeString()}
          </div>
        )}
      </div>
      <div
        className={`px-3 py-2 border-t ${theme === 'dark' ? 'border-zinc-800' : 'border-zinc-200'}`}
      >
        <button
          className={`w-full px-3 py-2 rounded text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${connectedImages.length > 0 ? (theme === 'dark' ? 'bg-green-600 hover:bg-green-500 text-white' : 'bg-green-500 hover:bg-green-600 text-white') : theme === 'dark' ? 'bg-zinc-700 text-zinc-400 cursor-not-allowed' : 'bg-zinc-200 text-zinc-500 cursor-not-allowed'}`}
          disabled={connectedImages.length === 0}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={async () => {
            if (connectedImages.length === 0) {
              alert('没有可下载的图片或视频。请将资源节点连接到此节点。');
              return;
            }

            const subfolder = (node.settings?.subfolder || '').trim();
            for (let i = 0; i < connectedImages.length; i++) {
              const assetUrl = connectedImages[i];
              const video = isVideoUrl(assetUrl);
              const ext = inferExtension(assetUrl, video);
              const baseName = `paicanvas_${crypto.randomUUID()}_${i}.${ext}`;
              const filename = subfolder
                ? `${subfolder.replace(/[\\/:*?"<>|]/g, '_')}_${baseName}`
                : baseName;
              await downloadAsset(assetUrl, filename);
            }

            updateNodeSettings(node.id, {
              lastSaved: new Date().toISOString(),
              savedFiles: connectedImages.map((url, index) => ({ url, index })),
              lastSavedUrls: [...connectedImages],
              serverStatus: 'connected',
            });

            if (subfolder) {
              addFolderToHistory(subfolder);
            }
          }}
        >
          {connectedImages.length > 1 ? <Download size={14} /> : <Save size={14} />}
          {connectedImages.length > 1 ? '批量下载' : '下载到本地'}
        </button>
      </div>
    </div>
  );
};
