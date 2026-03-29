import {
  Camera,
  ClipboardCopy,
  Code,
  CopyPlus,
  FileSearch,
  ImagePlus,
  Link as LinkIcon,
  Loader2,
  Mic2,
  Sparkles,
} from 'lucide-react';
import type { GraphConnection, GraphNode, GraphNodeByType } from '../../domains/types/graphTypes';
import type { VideoAnalyzeSettings } from '../types';
import { buildGraphConnection, buildGraphNode } from '../../domains/graph/graphAdapter';
import type { ApiConfig } from '../../stores/apiConfigStore';

type Updater<T> = T | ((prev: T) => T);
type NodeAction = (...args: unknown[]) => void;

type VideoAnalyzeNodeProps = {
  node?: GraphNodeByType<'video-analyze'> | null;
  theme: string;
  apiConfigs?: ApiConfig[];
  getConnectedVideoInputNode?: (nodeId: string) => GraphNode | null;
  handleAutoVideoAnalysis?: NodeAction;
  handleGeneratePrompts?: NodeAction;
  updateNodeSettings?: (nodeId: string, updates: Partial<VideoAnalyzeSettings>) => void;
  setNodes?: (updater: Updater<GraphNode[]>) => void;
  setConnections?: (updater: Updater<GraphConnection[]>) => void;
};

export const VideoAnalyzeNode = (
  {
    node = null,
    theme,
    apiConfigs = [],
    getConnectedVideoInputNode,
    handleAutoVideoAnalysis,
    handleGeneratePrompts,
    updateNodeSettings,
    setNodes,
    setConnections,
  }: VideoAnalyzeNodeProps = {} as VideoAnalyzeNodeProps,
) => {
  if (!node) return null;

  const analysisMode = node.settings?.analysisMode || 'manual';
  const analysisResults = (
    Array.isArray(node.settings?.analysisResults) ? node.settings.analysisResults : []
  ) as any[];
  const voiceoverResults = (
    Array.isArray(node.settings?.voiceoverResults) ? node.settings.voiceoverResults : []
  ) as any[];
  const manualResults = (Array.isArray(node.analysisResults) ? node.analysisResults : []) as any[];

  return (
    <div
      className={`relative w-full h-full flex flex-col transition-colors pointer-events-auto video-analyze-container ${theme === 'dark' ? 'bg-zinc-900/80' : 'bg-zinc-100'}`}
      onClick={(e) => {
        // 检查是否有文本选择，如果有则不阻止事件
        const selection = window.getSelection();
        if (selection && selection.toString().length > 0) {
          return; // 允许文本选择
        }
        // 检查是否点击在可交互元素上
        const target = e.target as HTMLElement;
        if (
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.tagName === 'BUTTON' ||
            target.isContentEditable ||
            target.closest('input, textarea, select, button, [contenteditable="true"]'))
        ) {
          return; // 允许交互元素正常工作
        }
        e.stopPropagation();
      }}
    >
      <div className="flex items-center justify-between px-3 py-2 border-b text-xs font-semibold">
        <div className="flex items-center gap-1.5">
          <FileSearch size={13} className="text-blue-500" />
          <span>视频拆解 / 提示词反推</span>
        </div>
      </div>

      <div className="flex-1 flex flex-col gap-3 p-3 overflow-hidden min-h-0">
        {(() => {
          const connectedNode = getConnectedVideoInputNode?.(node.id) ?? null;
          if (!connectedNode || connectedNode.type !== 'video-input') {
            return (
              <div className="flex flex-col items-center justify-center flex-1 gap-2 text-[11px] text-zinc-500">
                <LinkIcon size={24} className="text-zinc-400" />
                <span>请连接一个视频输入节点</span>
              </div>
            );
          }

          const videoInputNode = connectedNode;
          const videoFileName = videoInputNode.videoFileName || '未命名视频';
          const videoDuration = videoInputNode.videoMeta?.duration || 0;
          const selectedKeyframes = videoInputNode.selectedKeyframes || [];

          return (
            <>
              <div className="space-y-2">
                <div
                  className={`text-[11px] px-2 py-1.5 rounded border ${theme === 'dark' ? 'bg-zinc-800 border-zinc-700' : 'bg-zinc-50 border-zinc-300'}`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-zinc-500">关联的视频</span>
                  </div>
                  <div className="text-zinc-700 dark:text-zinc-300">
                    <div>文件名: {videoFileName}</div>
                    <div>总时长: {videoDuration.toFixed(1)}s</div>
                    <div>已选关键帧: {selectedKeyframes.length} 个</div>
                  </div>
                </div>

                {/* 模式选择切换按钮 */}
                <div
                  className={`flex items-center gap-2 p-1 rounded-lg border shadow-inner ${
                    theme === 'dark' ? 'bg-zinc-800 border-zinc-700' : 'bg-zinc-100 border-zinc-200'
                  }`}
                >
                  <button
                    onClick={() => updateNodeSettings(node.id, { analysisMode: 'manual' })}
                    className={`flex-1 py-1 px-2 text-[11px] rounded transition-all flex justify-center items-center gap-1 ${
                      analysisMode === 'manual'
                        ? theme === 'dark'
                          ? 'bg-zinc-600 shadow-md text-blue-300 font-bold'
                          : 'bg-white shadow-md text-blue-600 font-bold'
                        : theme === 'dark'
                          ? 'text-zinc-500 hover:text-zinc-300'
                          : 'text-zinc-500 hover:text-zinc-700'
                    }`}
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <Camera size={12} /> 手动选帧拆解
                  </button>
                  <button
                    onClick={() => updateNodeSettings(node.id, { analysisMode: 'auto' })}
                    className={`flex-1 py-1 px-2 text-[11px] rounded transition-all flex justify-center items-center gap-1 ${
                      analysisMode === 'auto'
                        ? theme === 'dark'
                          ? 'bg-zinc-600 shadow-md text-purple-300 font-bold'
                          : 'bg-white shadow-md text-purple-600 font-bold'
                        : theme === 'dark'
                          ? 'text-zinc-500 hover:text-zinc-300'
                          : 'text-zinc-500 hover:text-zinc-700'
                    }`}
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <Sparkles size={12} /> AI 导演拆解
                  </button>
                </div>

                {analysisMode === 'manual' && (
                  <>
                    <div className="flex items-center gap-2">
                      <label className="text-[11px] text-zinc-500">按时间段分组:</label>
                      <input
                        type="number"
                        min="1"
                        max="30"
                        value={node.settings?.segmentDuration || 3}
                        onChange={(e) =>
                          updateNodeSettings(node.id, {
                            segmentDuration: parseInt(e.currentTarget.value) || 3,
                          })
                        }
                        className={`w-16 px-2 py-1 text-[11px] rounded border ${theme === 'dark' ? 'bg-zinc-800 border-zinc-700 text-zinc-300' : 'bg-white border-zinc-300 text-zinc-800'}`}
                        onMouseDown={(e) => e.stopPropagation()}
                      />
                      <span className="text-[11px] text-zinc-500">秒</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="text-[11px] text-zinc-500">模型:</label>
                      <select
                        value={node.settings?.model || 'gemini-3-pro'}
                        onChange={(e) =>
                          updateNodeSettings(node.id, { model: e.currentTarget.value })
                        }
                        className={`flex-1 px-2 py-1 text-[11px] rounded border ${theme === 'dark' ? 'bg-zinc-800 border-zinc-700 text-zinc-300' : 'bg-zinc-50 border-zinc-300 text-zinc-800'}`}
                        onMouseDown={(e) => e.stopPropagation()}
                      >
                        {apiConfigs
                          .filter(
                            (c) =>
                              c.type === 'Chat' &&
                              ['gemini-3-pro', 'gpt-5-1', 'gpt-5-2', 'deepseek-v3'].includes(c.id),
                          )
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.provider}
                            </option>
                          ))}
                      </select>
                    </div>
                  </>
                )}

                <button
                  onClick={() =>
                    analysisMode === 'auto'
                      ? handleAutoVideoAnalysis(node.id)
                      : handleGeneratePrompts(node.id)
                  }
                  disabled={
                    node.isGenerating ||
                    (analysisMode === 'manual' && selectedKeyframes.length === 0)
                  }
                  className={`w-full px-3 py-2 rounded text-xs font-medium transition-colors flex items-center justify-center gap-2 ${
                    node.isGenerating
                      ? 'bg-zinc-600 text-zinc-400 cursor-not-allowed'
                      : analysisMode === 'auto'
                        ? 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-lg'
                        : 'bg-blue-600 hover:bg-blue-500 text-white'
                  }`}
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  {node.isGenerating ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>{analysisMode === 'auto' ? 'AI 正在拉片分析中...' : '生成中...'}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={14} />
                      <span>
                        {analysisMode === 'auto' ? '开始全自动拆解视频' : '为选中关键帧生成提示词'}
                      </span>
                    </>
                  )}
                </button>

                {node.errorMsg && (
                  <div className="text-[10px] text-red-500 px-2 py-1 rounded bg-red-500/10">
                    {node.errorMsg}
                  </div>
                )}
              </div>

              {/* 结果展示区 (Auto 模式) */}
              {analysisMode === 'auto' && analysisResults.length > 0 && (
                <div className="flex-1 overflow-y-auto custom-scrollbar pt-2">
                  {/* 口播文案 (Voiceover) */}
                  {voiceoverResults.length > 0 && (
                    <div
                      className={`p-2 rounded-lg mb-4 ${theme === 'dark' ? 'bg-zinc-700/50 border border-zinc-700' : 'bg-zinc-50 border border-blue-200'}`}
                    >
                      <h4
                        className={`text-xs font-semibold mb-2 flex items-center gap-1 ${theme === 'dark' ? 'text-white' : 'text-blue-700'}`}
                      >
                        <Mic2 size={12} /> 提取口播文案
                      </h4>
                      <div className="space-y-1">
                        {voiceoverResults.map((v, i) => (
                          <p
                            key={i}
                            className={`text-[10px] select-text cursor-text ${theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'}`}
                            onMouseDown={(e) => e.stopPropagation()}
                          >
                            <span className="font-mono text-xs mr-2 opacity-70">
                              [{v.time_range || `${v.time}s`}]
                            </span>
                            {v.text || <span className="text-zinc-400 italic">（无口播）</span>}
                          </p>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 场景拆解结果 */}
                  <h4
                    className={`text-xs font-semibold mb-3 flex items-center gap-1 ${theme === 'dark' ? 'text-white' : 'text-zinc-800'}`}
                  >
                    <Camera size={12} /> 导演级场景分析 ({analysisResults.length} 场景)
                  </h4>

                  <div className="space-y-4">
                    {analysisResults.map((scene, i) => (
                      <div
                        key={i}
                        className={`p-3 rounded-lg ${theme === 'dark' ? 'bg-zinc-800 border border-zinc-700' : 'bg-zinc-50 border border-zinc-200'}`}
                      >
                        <h5
                          className={`text-sm font-bold mb-2 ${theme === 'dark' ? 'text-purple-400' : 'text-purple-700'}`}
                        >
                          场景 {scene.scene_index || scene.scene_id || i + 1}{' '}
                          <span className="text-xs font-normal opacity-70 ml-2">
                            ({scene.time_range})
                          </span>
                        </h5>

                        {/* 视觉分析 */}
                        <div className="text-[11px] space-y-1 mb-3">
                          {scene.keyframes?.[0]?.description && (
                            <p
                              className={`select-text cursor-text ${theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'}`}
                              onMouseDown={(e) => e.stopPropagation()}
                            >
                              <span className="font-semibold mr-1">运镜/动态:</span>{' '}
                              {scene.keyframes[0].description}
                            </p>
                          )}
                          {scene.global_tags?.style?.[0] && (
                            <p
                              className={`select-text cursor-text ${theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'}`}
                              onMouseDown={(e) => e.stopPropagation()}
                            >
                              <span className="font-semibold mr-1">氛围/风格:</span>{' '}
                              {scene.global_tags.style[0]}
                            </p>
                          )}
                        </div>

                        {/* 提示词输出 */}
                        <div className="space-y-2">
                          {/* 即梦 Prompt */}
                          {scene.keyframes?.[0]?.jimeng_prompt && (
                            <div
                              className={`p-2 rounded ${theme === 'dark' ? 'bg-zinc-700 border border-zinc-600' : 'bg-zinc-50 border border-gray-300'}`}
                            >
                              <h6
                                className={`text-[10px] font-semibold mb-1 flex items-center gap-1 ${theme === 'dark' ? 'text-yellow-300' : 'text-yellow-700'}`}
                              >
                                <Code size={10} /> 即梦 Prompt
                              </h6>
                              <p
                                className={`text-[10px] whitespace-pre-wrap select-text cursor-text ${theme === 'dark' ? 'text-zinc-200' : 'text-zinc-800'}`}
                                onMouseDown={(e) => e.stopPropagation()}
                              >
                                {scene.keyframes[0].jimeng_prompt}
                              </p>
                              <button
                                onClick={() =>
                                  navigator.clipboard.writeText(scene.keyframes[0].jimeng_prompt)
                                }
                                className="mt-1 flex items-center text-[9px] text-blue-400 hover:text-blue-300"
                                onMouseDown={(e) => e.stopPropagation()}
                              >
                                <ClipboardCopy size={10} className="mr-1" /> 复制
                              </button>
                            </div>
                          )}

                          {/* MJ Prompt */}
                          {scene.keyframes?.[0]?.mj_prompt && (
                            <div
                              className={`p-2 rounded ${theme === 'dark' ? 'bg-zinc-700 border border-zinc-600' : 'bg-zinc-50 border border-gray-300'}`}
                            >
                              <h6
                                className={`text-[10px] font-semibold mb-1 flex items-center gap-1 ${theme === 'dark' ? 'text-green-300' : 'text-green-700'}`}
                              >
                                <Code size={10} /> MJ Prompt
                              </h6>
                              <p
                                className={`text-[10px] whitespace-pre-wrap select-text cursor-text ${theme === 'dark' ? 'text-zinc-200' : 'text-zinc-800'}`}
                                onMouseDown={(e) => e.stopPropagation()}
                              >
                                {scene.keyframes[0].mj_prompt}
                              </p>
                              <button
                                onClick={() =>
                                  navigator.clipboard.writeText(scene.keyframes[0].mj_prompt)
                                }
                                className="mt-1 flex items-center text-[9px] text-blue-400 hover:text-blue-300"
                                onMouseDown={(e) => e.stopPropagation()}
                              >
                                <ClipboardCopy size={10} className="mr-1" /> 复制
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 结果展示区 (Manual 模式) */}
              {analysisMode === 'manual' && manualResults.length > 0 ? (
                <div className="space-y-3 flex-1 flex flex-col min-h-0">
                  <div className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300 shrink-0">
                    拆解提示词 ({manualResults.length} 个场景)
                  </div>
                  <div className="space-y-3 flex-1 overflow-y-auto custom-scrollbar min-h-0">
                    {manualResults.map((result, idx) => {
                      const selectedFrames = Array.isArray(videoInputNode.selectedKeyframes)
                        ? videoInputNode.selectedKeyframes
                        : [];
                      const nodeFrames = Array.isArray(videoInputNode.frames)
                        ? videoInputNode.frames
                        : [];
                      // 获取关键帧对应的图片URL（从videoInputNode的frames或selectedKeyframes中查找）
                      const getFrameImageUrl = (frameTime: number) => {
                        // 先从selectedKeyframes中查找
                        const selectedFrame = selectedFrames.find(
                          (f) => Math.abs((f.time || 0) - frameTime) < 0.1,
                        );
                        if (selectedFrame) return selectedFrame.url;
                        // 再从frames中查找
                        const frame = nodeFrames.find(
                          (f) => Math.abs((f.time || 0) - frameTime) < 0.1,
                        );
                        return frame?.url || null;
                      };

                      const keyframes: any[] = Array.isArray(result.keyframes)
                        ? result.keyframes
                        : [];
                      // 获取当前场景的主要关键帧（prev/current/next）
                      const currentKeyframe =
                        keyframes.find((k) => k.type === 'current') || keyframes[0];
                      const prevKeyframe = keyframes.find((k) => k.type === 'prev');
                      const nextKeyframe = keyframes.find((k) => k.type === 'next');

                      // 获取简短描述（使用current的描述，如果没有则使用第一个）
                      const shortDescription =
                        currentKeyframe?.description || keyframes[0]?.description || '无描述';

                      return (
                        <div
                          key={idx}
                          className={`p-3 rounded-lg border ${theme === 'dark' ? 'bg-zinc-800 border-zinc-700' : 'bg-white border-zinc-300'}`}
                        >
                          {/* 场景标题和时间区间 */}
                          <div className="flex items-center justify-between mb-2">
                            <div className="font-medium text-[11px] text-zinc-800 dark:text-zinc-200">
                              场景 {result.scene_index || idx + 1}
                            </div>
                            <div className="text-[10px] text-zinc-500">{result.time_range}</div>
                          </div>

                          {/* 简短描述 */}
                          <div
                            className="text-[10px] text-zinc-600 dark:text-zinc-400 mb-3 line-clamp-2 select-text cursor-text"
                            onMouseDown={(e) => e.stopPropagation()}
                          >
                            {shortDescription}
                          </div>

                          {/* 关键帧缩略图 */}
                          <div className="grid grid-cols-3 gap-2 mb-3">
                            {[prevKeyframe, currentKeyframe, nextKeyframe].map((kf, kfIdx) => {
                              if (!kf)
                                return (
                                  <div
                                    key={kfIdx}
                                    className="aspect-video bg-zinc-200 dark:bg-zinc-700 rounded"
                                  ></div>
                                );
                              const imageUrl = getFrameImageUrl(kf.time);
                              return (
                                <div
                                  key={kfIdx}
                                  className="relative aspect-video bg-black rounded overflow-hidden"
                                >
                                  {imageUrl ? (
                                    <img
                                      src={imageUrl}
                                      className="w-full h-full object-cover"
                                      alt={`关键帧 ${kfIdx + 1}`}
                                      loading="lazy"
                                    />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center text-[8px] text-zinc-500">
                                      {kf.type === 'prev'
                                        ? '上一帧'
                                        : kf.type === 'current'
                                          ? '当前帧'
                                          : '下一帧'}
                                    </div>
                                  )}
                                  <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[8px] px-1 py-0.5 text-center">
                                    {kf.time.toFixed(1)}s
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* 提示词列表 */}
                          <div className="space-y-2">
                            {(() => {
                              const resultKeyframes: any[] = Array.isArray(result.keyframes)
                                ? result.keyframes
                                : [];
                              return resultKeyframes.map((kf, kfIdx) => (
                                <div key={kfIdx} className="space-y-1.5">
                                  <div className="text-[9px] text-zinc-500">
                                    {kf.type === 'prev'
                                      ? '上一帧'
                                      : kf.type === 'current'
                                        ? '当前帧'
                                        : '下一帧'}{' '}
                                    ({kf.time.toFixed(1)}s)
                                  </div>

                                  {/* MJ 提示词 */}
                                  {kf.mj_prompt && (
                                    <div
                                      className={`p-2 rounded border ${theme === 'dark' ? 'bg-zinc-900 border-zinc-600' : 'bg-zinc-50 border-zinc-200'}`}
                                    >
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="flex-1">
                                          <div className="text-[9px] text-zinc-500 mb-1">
                                            Midjourney 提示词
                                          </div>
                                          <div
                                            className="text-[10px] text-zinc-700 dark:text-zinc-300 break-words select-text cursor-text"
                                            onMouseDown={(e) => e.stopPropagation()}
                                          >
                                            {kf.mj_prompt}
                                          </div>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                          <button
                                            onClick={async () => {
                                              try {
                                                await navigator.clipboard.writeText(kf.mj_prompt);
                                                alert('已复制到剪贴板');
                                              } catch (e) {
                                                alert('复制失败');
                                              }
                                            }}
                                            className={`p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors ${theme === 'dark' ? 'text-zinc-400 hover:text-zinc-300' : 'text-zinc-500 hover:text-zinc-700'}`}
                                            onMouseDown={(e) => e.stopPropagation()}
                                            title="复制"
                                          >
                                            <CopyPlus size={12} />
                                          </button>
                                          <button
                                            onClick={() => {
                                              // node.x/node.y 为 world 坐标，不能再 screenToWorld
                                              const worldX = node.x + node.width + 100;
                                              const worldY = node.y + node.height / 2;
                                              const newNodeId = `node-${crypto.randomUUID()}`;

                                              // 创建图生图节点
                                              const genImageNode = buildGraphNode({
                                                id: newNodeId,
                                                type: 'gen-image',
                                                x: worldX - 180,
                                                y: worldY - 170,
                                                width: 360,
                                                height: 340,
                                                settings: {
                                                  model: 'mj-v6',
                                                  prompt: kf.mj_prompt,
                                                  ratio: 'Auto',
                                                  resolution: 'Auto',
                                                },
                                              });

                                              setNodes((prev) => [...prev, genImageNode]);

                                              // 创建预览节点并连接
                                              setTimeout(() => {
                                                const previewWorldX = node.x + node.width + 200;
                                                const previewWorldY = node.y + node.height / 2;
                                                const previewNodeId = `node-${crypto.randomUUID()}`;
                                                const previewNode = buildGraphNode({
                                                  id: previewNodeId,
                                                  type: 'preview',
                                                  x: previewWorldX - 160,
                                                  y: previewWorldY - 130,
                                                  width: 320,
                                                  height: 260,
                                                });

                                                setNodes((prev) => [...prev, previewNode]);

                                                // 连接图生图节点到预览节点
                                                setConnections((prev) => [
                                                  ...prev,
                                                  buildGraphConnection({
                                                    id: `conn-${crypto.randomUUID()}`,
                                                    from: newNodeId,
                                                    to: previewNodeId,
                                                  }),
                                                ]);
                                              }, 50);
                                            }}
                                            className={`p-1 rounded hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors text-blue-600 dark:text-blue-400`}
                                            onMouseDown={(e) => e.stopPropagation()}
                                            title="生成图生图节点"
                                          >
                                            <ImagePlus size={12} />
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  )}

                                  {/* 即梦提示词 */}
                                  {kf.jimeng_prompt && (
                                    <div
                                      className={`p-2 rounded border ${theme === 'dark' ? 'bg-zinc-900 border-zinc-600' : 'bg-zinc-50 border-zinc-200'}`}
                                    >
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="flex-1">
                                          <div className="text-[9px] text-zinc-500 mb-1">
                                            即梦提示词
                                          </div>
                                          <div
                                            className="text-[10px] text-zinc-700 dark:text-zinc-300 break-words select-text cursor-text"
                                            onMouseDown={(e) => e.stopPropagation()}
                                          >
                                            {kf.jimeng_prompt}
                                          </div>
                                        </div>
                                        <button
                                          onClick={async () => {
                                            try {
                                              await navigator.clipboard.writeText(kf.jimeng_prompt);
                                              alert('已复制到剪贴板');
                                            } catch (e) {
                                              alert('复制失败');
                                            }
                                          }}
                                          className={`p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors ${theme === 'dark' ? 'text-zinc-400 hover:text-zinc-300' : 'text-zinc-500 hover:text-zinc-700'}`}
                                          onMouseDown={(e) => e.stopPropagation()}
                                          title="复制"
                                        >
                                          <CopyPlus size={12} />
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ));
                            })()}
                          </div>

                          {/* 全局标签 */}
                          {result.global_tags && (
                            <div className="mt-2 pt-2 border-t border-zinc-300 dark:border-zinc-700">
                              <div className="text-[9px] text-zinc-500 mb-1">全局标签</div>
                              <div className="flex flex-wrap gap-1">
                                {Object.entries(result.global_tags).map(
                                  ([key, values]) =>
                                    Array.isArray(values) &&
                                    values.map((val, valIdx) => (
                                      <span
                                        key={`${key}-${valIdx}`}
                                        className="text-[8px] px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300"
                                      >
                                        {val}
                                      </span>
                                    )),
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </>
          );
        })()}
      </div>
    </div>
  );
};
