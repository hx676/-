import type { DragEvent, DragEventHandler, MouseEvent } from 'react';
import { CheckCircle2, Video } from 'lucide-react';
import type { GraphNode } from '../../../../domains/types/graphTypes';

type VideoInputNodeProps = {
  node: GraphNode;
  theme: string;
  handleVideoDrop: (nodeId: string, event: DragEvent<HTMLDivElement>) => void;
  handleDragOver: DragEventHandler<HTMLDivElement>;
  handleDragLeave: DragEventHandler<HTMLDivElement>;
  handleVideoFileUpload: (nodeId: string, file?: File) => void;
  handleAutoExtractKeyframes: (nodeId: string, fps: number) => void;
  handleSmartExtractKeyframes: (nodeId: string, maxFrames: number) => void;
  handleToggleKeyframe: (
    nodeId: string,
    frame: { time?: number; url?: string },
    index?: number,
    event?: MouseEvent<HTMLButtonElement>,
  ) => void;
  openFrameContextMenu: (
    event: MouseEvent<HTMLButtonElement>,
    nodeId: string,
    frame: { time?: number; url?: string },
  ) => void;
};

export const VideoInputNode = ({
  node,
  theme,
  handleVideoDrop,
  handleDragOver,
  handleDragLeave,
  handleVideoFileUpload,
  handleAutoExtractKeyframes,
  handleSmartExtractKeyframes,
  handleToggleKeyframe,
  openFrameContextMenu,
}: VideoInputNodeProps) => {
  return (
    <div
      className={`relative w-full h-full flex flex-col transition-colors pointer-events-auto drop-zone video-input-container ${
        theme === 'dark' ? 'bg-zinc-900/80' : 'bg-zinc-100'
      }`}
      onDrop={(e) => handleVideoDrop(node.id, e)}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
    >
      <div className="flex items-center justify-between px-3 py-2 border-b text-xs font-semibold">
        <div className="flex items-center gap-1.5">
          <Video size={13} className="text-blue-500" />
          <span>视频输入</span>
        </div>
        <div className="flex items-center gap-2 text-[10px] text-zinc-500">
          {node.videoMeta?.duration ? (
            <span>时长 {node.videoMeta.duration.toFixed(1)}s</span>
          ) : null}
          {node.videoMeta?.w ? (
            <span>
              {node.videoMeta.w}x{node.videoMeta.h}
            </span>
          ) : null}
          {node.selectedKeyframes?.length ? (
            <span className="text-blue-500">关键帧 {node.selectedKeyframes.length} 个</span>
          ) : null}
        </div>
      </div>

      <div className="flex-1 flex flex-col gap-3 p-3 overflow-hidden min-h-0">
        {node.content ? (
          <div className="space-y-2">
            <div className="relative w-full aspect-video bg-black rounded-lg overflow-hidden flex items-center justify-center">
              <video
                src={node.content}
                controls
                className="w-full h-full object-contain"
                draggable={false}
              />
            </div>
            <div className="flex items-center gap-2">
              <label
                className="bg-blue-600 hover:bg-blue-500 text-white px-3 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer"
                onMouseDown={(e) => e.stopPropagation()}
              >
                更换视频
                <input
                  type="file"
                  className="hidden"
                  accept="video/*"
                  onChange={(e) => handleVideoFileUpload(node.id, e.target.files?.[0])}
                />
              </label>
              <button
                className={`px-3 py-1.5 rounded text-xs border transition-colors ${
                  theme === 'dark'
                    ? 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:border-blue-500 hover:text-blue-400'
                    : 'border-zinc-300 hover:border-blue-500 hover:text-blue-600'
                }`}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={() => handleAutoExtractKeyframes(node.id, 2)}
              >
                自动抽帧（2fps）
              </button>
              <button
                className={`px-3 py-1.5 rounded text-xs border transition-colors ${
                  theme === 'dark'
                    ? 'bg-green-600/40 border-green-500 text-green-200 hover:bg-green-600/60 hover:border-green-400'
                    : 'bg-green-50 border-green-300 hover:border-green-500 hover:text-green-600'
                }`}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={() => handleSmartExtractKeyframes(node.id, 30)}
              >
                智能抽帧
              </button>
              {node.extractingFrames && (
                <span className="text-[11px] text-blue-500">抽帧中...</span>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center flex-1 gap-3">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center border ${
                theme === 'dark' ? 'bg-zinc-800 border-zinc-700/50' : 'bg-zinc-100 border-zinc-300'
              }`}
            >
              <Video
                className={`w-6 h-6 ${theme === 'dark' ? 'text-zinc-500' : 'text-zinc-400'}`}
              />
            </div>
            <label
              className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer"
              onMouseDown={(e) => e.stopPropagation()}
            >
              选择或拖拽视频
              <input
                type="file"
                className="hidden"
                accept="video/*"
                onChange={(e) => handleVideoFileUpload(node.id, e.target.files?.[0])}
              />
            </label>
            <div className="text-[10px] text-center text-zinc-500 pointer-events-none">
              支持 MP4/WEBM，拖拽或 Ctrl+V 不可用
            </div>
          </div>
        )}

        <div className="flex items-center justify-between text-[11px] text-zinc-500">
          <span>抽帧缩略图</span>
          <span>{(node.frames || []).length} 张</span>
        </div>
        <div
          className="grid gap-3 w-full overflow-y-auto custom-scrollbar flex-1 min-h-0"
          style={{
            gridTemplateColumns: 'repeat(auto-fill, minmax(clamp(140px, 20vw, 240px), 1fr))',
            gridAutoRows: 'minmax(110px, auto)',
          }}
        >
          {(node.frames || []).length === 0 ? (
            <div
              className={`col-span-full text-[11px] text-zinc-500 text-center py-4 border rounded ${
                theme === 'dark' ? 'bg-zinc-800/40 border-zinc-700' : 'bg-white/40 border-zinc-300'
              }`}
            >
              点击「自动抽帧」即可生成缩略图
            </div>
          ) : (
            (node.frames || []).map((frame, idx) => {
              const selected = (node.selectedKeyframes || []).some(
                (f) => f.url === frame.url && f.time === frame.time,
              );
              return (
                <button
                  key={`${frame.url}-${idx}`}
                  className={`relative rounded border overflow-hidden group ${selected ? 'ring-2 ring-blue-500' : ''}`}
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => handleToggleKeyframe(node.id, frame, idx, e)}
                  onContextMenu={(e) => openFrameContextMenu(e, node.id, frame)}
                >
                  <img
                    src={frame.url}
                    className="w-full aspect-video object-contain bg-black"
                    alt={`frame-${idx}`}
                    loading="lazy"
                  />
                  <div className="absolute left-1 top-1 text-[10px] px-1 py-0.5 rounded bg-black/60 text-white">
                    {frame.time.toFixed(2)}s
                  </div>
                  <div className="absolute right-1 top-1 w-4 h-4 rounded-full border border-white/80 bg-black/40 flex items-center justify-center">
                    {selected ? <CheckCircle2 size={10} className="text-white" /> : null}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
