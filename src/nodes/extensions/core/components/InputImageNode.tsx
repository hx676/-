import type { ChangeEvent, DragEvent, DragEventHandler, MouseEvent } from 'react';
import { Brush, Image as ImageIcon } from 'lucide-react';
import { MaskEditor } from '../../../../components/Canvas/MaskEditor';
import type { GraphNode } from '../../../../domains/types/graphTypes';

type Updater<T> = T | ((prev: T) => T);

type InputImageNodeProps = {
  node: GraphNode;
  theme: string;
  view: { x: number; y: number; zoom: number };
  isPerformanceMode: boolean;
  isVideoUrl: (url?: string) => boolean;
  handleDrop: (nodeId: string, event: DragEvent<HTMLDivElement>) => void;
  handleDragOver: DragEventHandler<HTMLDivElement>;
  handleDragLeave: DragEventHandler<HTMLDivElement>;
  handleInputImageRightClick: (event: MouseEvent<HTMLDivElement>, nodeId: string) => void;
  handleFileUpload: (nodeId: string, event: ChangeEvent<HTMLInputElement>) => void;
  setNodes: (updater: Updater<GraphNode[]>) => void;
};

export const InputImageNode = ({
  node,
  theme,
  view,
  isPerformanceMode,
  isVideoUrl,
  handleDrop,
  handleDragOver,
  handleDragLeave,
  handleInputImageRightClick,
  handleFileUpload,
  setNodes,
}: InputImageNodeProps) => {
  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center transition-colors pointer-events-auto drop-zone ${
        theme === 'dark'
          ? 'bg-zinc-900 group-hover:bg-zinc-800'
          : 'bg-zinc-100 group-hover:bg-zinc-200'
      }`}
      onDrop={(e) => handleDrop(node.id, e)}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onContextMenu={(e) => handleInputImageRightClick(e, node.id)}
    >
      {node.content ? (
        <div className="relative w-full h-full">
          {isVideoUrl(node.content) ? (
            <video
              src={node.content}
              controls
              className="w-full h-full object-contain bg-black/50"
              draggable={false}
              style={{
                imageRendering: view.zoom >= 1 ? 'auto' : 'crisp-edges',
                WebkitFontSmoothing: 'antialiased',
              }}
            />
          ) : (
            <img
              src={node.content}
              className="w-full h-full object-contain bg-black/50"
              draggable={false}
              loading="lazy"
              style={{
                imageRendering: view.zoom >= 1 ? 'auto' : 'crisp-edges',
                WebkitFontSmoothing: 'antialiased',
              }}
            />
          )}
          {node.dimensions && (
            <div
              className={`absolute bottom-2 right-2 text-[10px] px-1.5 py-0.5 rounded backdrop-blur-sm border ${
                theme === 'dark'
                  ? 'bg-black/70 text-white border-white/10'
                  : 'bg-white/80 text-zinc-800 border-zinc-200'
              }`}
            >
              {node.dimensions.w}x{node.dimensions.h}
            </div>
          )}
          {/* 悬浮菜单：当 isMasking 为 true 时强制隐藏 */}
          {!node.isMasking && (
            <div className="absolute inset-0 bg-black/40 transition-opacity gap-2 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center">
              <div className="flex items-center gap-2">
                <label
                  className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs backdrop-blur-sm border transition-colors ${
                    theme === 'dark'
                      ? 'bg-white/10 hover:bg-white/20 text-white border-white/10'
                      : 'bg-white hover:bg-zinc-100 text-zinc-800 border-zinc-300'
                  }`}
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  更换{' '}
                  <input
                    type="file"
                    className="hidden"
                    accept="image/*"
                    onChange={(e) => handleFileUpload(node.id, e)}
                  />
                </label>
                {!isVideoUrl(node.content) && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setNodes((prev) =>
                        prev.map((n) => (n.id === node.id ? { ...n, isMasking: !n.isMasking } : n)),
                      );
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs backdrop-blur-sm border transition-colors flex items-center gap-1 ${
                      theme === 'dark'
                        ? node.isMasking
                          ? 'bg-red-500/80 hover:bg-red-500 text-white border-red-400'
                          : 'bg-white/10 hover:bg-white/20 text-white border-white/10'
                        : node.isMasking
                          ? 'bg-red-500 hover:bg-red-600 text-white border-red-400'
                          : 'bg-white hover:bg-zinc-100 text-zinc-800 border-zinc-300'
                    }`}
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <Brush size={12} />
                    局部重绘
                  </button>
                )}
              </div>
              <div
                className={`text-[10px] text-center px-2 ${
                  theme === 'dark' ? 'text-zinc-300' : 'text-zinc-500'
                }`}
              >
                或拖放图片到此处
                <br />或 Ctrl+V 粘贴
              </div>
            </div>
          )}
          {/* 非编辑模式下的蒙版回显 */}
          {!node.isMasking && node.maskContent && (
            <div
              className="absolute inset-0 z-20 pointer-events-none"
              style={{
                background: 'rgba(255, 0, 0, 0.3)',
                mixBlendMode: 'multiply',
                WebkitMaskImage: `url(${node.maskContent})`,
                maskImage: `url(${node.maskContent})`,
                WebkitMaskSize: '100% 100%',
                maskSize: '100% 100%',
                WebkitMaskRepeat: 'no-repeat',
                maskRepeat: 'no-repeat',
              }}
            />
          )}
          {/* MaskEditor 组件 */}
          {node.isMasking && !isVideoUrl(node.content) && node.dimensions && (
            <MaskEditor
              nodeId={node.id}
              imageUrl={node.content}
              imageDimensions={node.dimensions}
              isActive={node.isMasking}
              isPerformanceMode={isPerformanceMode}
              onClose={() => {
                setNodes((prev) =>
                  prev.map((n) => (n.id === node.id ? { ...n, isMasking: false } : n)),
                );
              }}
              onSave={(maskDataUrl) => {
                console.log('蒙版已保存:', maskDataUrl);
              }}
              onUpdateNode={(nodeId, updates) => {
                setNodes((prev) => prev.map((n) => (n.id === nodeId ? { ...n, ...updates } : n)));
              }}
              theme={theme}
              view={view}
              maskContent={node.maskContent}
            />
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center h-full w-full">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-3 border ${
              theme === 'dark' ? 'bg-zinc-800 border-zinc-700/50' : 'bg-zinc-100 border-zinc-300'
            }`}
          >
            <ImageIcon
              className={`w-6 h-6 ${theme === 'dark' ? 'text-zinc-500' : 'text-zinc-400'}`}
            />
          </div>
          <label
            className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer pointer-events-auto"
            onMouseDown={(e) => e.stopPropagation()}
          >
            选择图片
            <input
              type="file"
              className="hidden"
              accept="image/*"
              onChange={(e) => handleFileUpload(node.id, e)}
            />
          </label>
          <div
            className={`text-[10px] text-center mt-2 pointer-events-none ${
              theme === 'dark' ? 'text-zinc-500' : 'text-zinc-500'
            }`}
          >
            或拖放图片到此处
            <br />或 Ctrl+V 粘贴
          </div>
        </div>
      )}
    </div>
  );
};
