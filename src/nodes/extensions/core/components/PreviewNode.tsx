import {
  ArrowRightSquare,
  Brush,
  Check,
  CopyPlus,
  FileText,
  Maximize2,
  MessageSquare,
  Image as ImageIcon,
} from 'lucide-react';
import { MaskEditor } from '../../../../components/Canvas/MaskEditor';
import type { GraphNode } from '../../../../domains/types/graphTypes';
import type { ChatFile } from '../../../../stores/chatStore';

type Updater<T> = T | ((prev: T) => T);
type NodeAction = (...args: unknown[]) => void;

type PreviewNodeProps = {
  node: GraphNode;
  theme: string;
  view: { x: number; y: number; zoom: number };
  connectedImages: string[];
  connectedTexts: string[];
  handlePreviewRightClick: NodeAction;
  setLightboxItem: NodeAction;
  isVideoUrl: (url?: string) => boolean;
  setNodes: (updater: Updater<GraphNode[]>) => void;
  getImageDimensions: (url: string) => Promise<{ w: number; h: number }>;
  addNode: NodeAction;
  setChatFiles: (updater: Updater<ChatFile[]>) => void;
  setIsChatOpen: (value: boolean) => void;
  isPerformanceMode: boolean;
};

const fitImageToContainer = (img: HTMLImageElement) => {
  const container = img.parentElement;
  if (!container || !img.naturalWidth || !img.naturalHeight) return;

  const containerWidth = container.clientWidth;
  const containerHeight = container.clientHeight;

  if (img.naturalWidth <= containerWidth && img.naturalHeight <= containerHeight) {
    img.style.width = `${img.naturalWidth}px`;
    img.style.height = `${img.naturalHeight}px`;
    img.style.maxWidth = '100%';
    img.style.maxHeight = '100%';
  } else {
    img.style.width = '';
    img.style.height = '';
    img.style.maxWidth = '100%';
    img.style.maxHeight = '100%';
  }
};

export const PreviewNode = ({
  node,
  theme,
  view,
  connectedImages,
  connectedTexts,
  handlePreviewRightClick,
  setLightboxItem,
  isVideoUrl,
  setNodes,
  getImageDimensions,
  addNode,
  setChatFiles,
  setIsChatOpen,
  isPerformanceMode,
}: PreviewNodeProps) => {
  const previewConnectedImages = connectedImages.length > 0 ? connectedImages : [];
  const previewConnectedTexts = connectedTexts.filter(
    (text) => typeof text === 'string' && text.trim().length > 0,
  );

  const allPreviewImages =
    node.previewMjImages && node.previewMjImages.length > 0
      ? node.previewMjImages
      : previewConnectedImages.length > 0
        ? previewConnectedImages
        : node.content && node.previewType !== 'text'
          ? [node.content]
          : [];

  const previewText =
    previewConnectedTexts.length > 0
      ? previewConnectedTexts.join('\n\n')
      : node.previewType === 'text' && typeof node.content === 'string'
        ? node.content
        : '';

  const hasStoredSelection =
    Array.isArray(node.selectedPreviewImages) ||
    (typeof node.selectedPreviewImage === 'string' && node.selectedPreviewImage.trim().length > 0);
  const selectedUrls: string[] = Array.isArray(node.selectedPreviewImages)
    ? node.selectedPreviewImages.filter(Boolean)
    : typeof node.selectedPreviewImage === 'string' && node.selectedPreviewImage.trim().length > 0
      ? [node.selectedPreviewImage]
      : [];
  const selectedUrlSet = new Set(selectedUrls);

  const hasMediaContent = allPreviewImages.length > 0;
  const hasTextContent = previewText.trim().length > 0;
  const hasContent = hasMediaContent || hasTextContent;
  const hasVideo = allPreviewImages.some((url) => isVideoUrl(url));
  const isMultiImage = allPreviewImages.length > 1;

  const primaryPreviewUrl = (() => {
    if (
      typeof node.selectedPreviewImage === 'string' &&
      node.selectedPreviewImage.trim().length > 0
    ) {
      return node.selectedPreviewImage;
    }
    if (selectedUrls.length > 0) return selectedUrls[selectedUrls.length - 1];
    if (allPreviewImages.length > 0) return allPreviewImages[0];
    return null;
  })();

  const previewMode = hasMediaContent
    ? hasVideo
      ? 'video'
      : 'image'
    : hasTextContent
      ? 'text'
      : 'empty';

  const resolveAppliedUrls = (): string[] => {
    if (selectedUrls.length > 0) return selectedUrls;
    if (!hasStoredSelection && allPreviewImages.length > 0) return [allPreviewImages[0]];
    return [];
  };

  const applySelectionUpdate = (
    updater: (prevSelected: string[]) => string[],
    activeUrl?: string | null,
  ) => {
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== node.id) return n;
        const prevSelected = Array.isArray(n.selectedPreviewImages)
          ? (n.selectedPreviewImages || []).filter(Boolean)
          : typeof n.selectedPreviewImage === 'string' && n.selectedPreviewImage.trim().length > 0
            ? [n.selectedPreviewImage]
            : [];
        const nextSelected = updater(prevSelected);
        const nextActive =
          activeUrl && activeUrl.trim().length > 0
            ? activeUrl
            : nextSelected.length > 0
              ? nextSelected[nextSelected.length - 1]
              : undefined;
        return {
          ...n,
          selectedPreviewImages: nextSelected,
          selectedPreviewImage: nextActive,
        };
      }),
    );
  };

  const sendTextToCanvas = () => {
    if (!previewText.trim()) return;
    const worldX = node.x + node.width + 100;
    const worldY = node.y + node.height / 2;
    addNode('text-node', worldX, worldY, null, previewText);
  };

  const sendMediaToCanvas = async () => {
    const urlsToSend = resolveAppliedUrls();
    if (urlsToSend.length === 0) return;

    const worldX = node.x + node.width + 100;
    const worldY = node.y + node.height / 2;
    const gapY = 46;

    for (let i = 0; i < urlsToSend.length; i++) {
      const url = urlsToSend[i];
      const isVideo = isVideoUrl(url);
      let dims;
      if (!isVideo) {
        try {
          const real = await getImageDimensions(url);
          if (real?.w && real?.h) dims = { w: real.w, h: real.h };
        } catch {
          // ignore
        }
      }
      addNode(isVideo ? 'video-input' : 'input-image', worldX, worldY + i * gapY, null, url, dims);
    }
  };

  const sendToChat = () => {
    const files =
      previewMode === 'text'
        ? previewText.trim()
          ? [
              {
                name: 'Preview.txt',
                type: 'text/plain',
                content: previewText,
                isImage: false,
                isVideo: false,
                isAudio: false,
                isCode: true,
                fileExt: 'txt',
              },
            ]
          : []
        : resolveAppliedUrls().map((url, idx) => {
            const isVideo = isVideoUrl(url);
            return {
              name: isVideo ? `Preview-${idx + 1}.mp4` : `Preview-${idx + 1}.png`,
              type: isVideo ? 'video/mp4' : 'image/png',
              content: url,
              isImage: !isVideo,
              isVideo,
              isAudio: false,
              fromPreview: true,
            };
          });

    if (files.length === 0) return;
    setChatFiles((prev) => [...prev, ...files]);
    setIsChatOpen(true);
  };

  const renderMediaContent = () => {
    if (!hasMediaContent || !primaryPreviewUrl) return null;

    if (isVideoUrl(primaryPreviewUrl) || node.previewType === 'video') {
      return (
        <video
          src={primaryPreviewUrl}
          className="w-full h-full object-contain bg-black"
          controls
          draggable={false}
        />
      );
    }

    if (isMultiImage) {
      return (
        <div
          className={`w-full h-full grid gap-0.5 p-0.5 ${
            allPreviewImages.length === 4
              ? 'grid-cols-2 grid-rows-2'
              : allPreviewImages.length <= 2
                ? 'grid-cols-2'
                : 'grid-cols-2'
          }`}
          style={{ gridAutoRows: allPreviewImages.length > 4 ? 'minmax(0, 1fr)' : undefined }}
        >
          {allPreviewImages.map((imgUrl, idx) => {
            const isImplicitDefaultSelected = !hasStoredSelection && idx === 0;
            const isSelected = selectedUrlSet.has(imgUrl) || isImplicitDefaultSelected;
            return (
              <div
                key={idx}
                className={`relative w-full h-full overflow-hidden bg-black flex items-center justify-center group cursor-pointer transition-all ${
                  isSelected
                    ? 'ring-2 ring-blue-500 ring-inset'
                    : 'hover:ring-1 hover:ring-white/30 hover:ring-inset'
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  const baseSelected = isImplicitDefaultSelected ? [imgUrl] : selectedUrls;

                  if (e.shiftKey) {
                    applySelectionUpdate((prevSelected) => {
                      const current =
                        !hasStoredSelection && prevSelected.length === 0
                          ? baseSelected
                          : prevSelected;
                      const next = new Set(current);
                      if (next.has(imgUrl)) next.delete(imgUrl);
                      else next.add(imgUrl);
                      return Array.from(next);
                    }, imgUrl);
                    return;
                  }

                  if (
                    isSelected &&
                    (selectedUrls.length === 1 ||
                      (!hasStoredSelection && isImplicitDefaultSelected))
                  ) {
                    applySelectionUpdate(() => [], null);
                  } else {
                    applySelectionUpdate(() => [imgUrl], imgUrl);
                  }
                }}
                draggable
                onDragStart={(e) => {
                  e.stopPropagation();
                  const applied = resolveAppliedUrls();
                  const shouldDragGroup =
                    applied.length > 1 && (selectedUrlSet.has(imgUrl) || isImplicitDefaultSelected);
                  const items = (shouldDragGroup ? applied : [imgUrl]).map((url) => ({
                    url,
                    type: isVideoUrl(url) ? 'video' : 'image',
                  }));
                  e.dataTransfer.setData(
                    'application/paicanvas-media',
                    JSON.stringify(items.length === 1 ? items[0] : { items }),
                  );
                  e.dataTransfer.effectAllowed = 'copy';
                }}
              >
                {isSelected && (
                  <div className="absolute top-1 left-1 z-30 bg-blue-500 text-white text-[9px] px-1.5 py-0.5 rounded font-medium flex items-center gap-0.5">
                    <Check size={10} />
                    应用
                  </div>
                )}
                <div
                  className={`absolute top-1 right-1 z-30 text-[10px] px-1.5 py-0.5 rounded font-medium ${
                    isSelected
                      ? 'bg-blue-500/80 text-white'
                      : theme === 'dark'
                        ? 'bg-black/60 text-white/70'
                        : 'bg-white/60 text-zinc-700'
                  }`}
                >
                  {idx + 1}
                </div>
                <img
                  src={imgUrl}
                  className="max-w-full max-h-full w-auto h-auto object-contain"
                  alt={`预览图 ${idx + 1}`}
                  draggable={false}
                  style={{
                    imageRendering: view.zoom < 1 ? 'crisp-edges' : 'auto',
                    WebkitFontSmoothing: 'antialiased',
                  }}
                  onError={(e) => {
                    console.error(`预览图片 ${idx + 1} 加载失败`);
                    e.currentTarget.style.display = 'none';
                  }}
                  onLoad={(e) => fitImageToContainer(e.currentTarget)}
                />
                {node.type === 'gen-image' && !node.isMasking && (
                  <div className="absolute inset-0 bg-black/40 transition-opacity opacity-0 group-hover:opacity-100 flex items-center justify-center">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const button = e.currentTarget;
                        const container = button.closest('.group');
                        const img = container?.querySelector('img') as HTMLImageElement | null;
                        if (img && img.naturalWidth && img.naturalHeight) {
                          setNodes((prev) =>
                            prev.map((n) =>
                              n.id === node.id
                                ? {
                                    ...n,
                                    isMasking: !n.isMasking,
                                    maskingImageUrl: imgUrl,
                                    maskingImageDimensions: {
                                      w: img.naturalWidth,
                                      h: img.naturalHeight,
                                    },
                                  }
                                : n,
                            ),
                          );
                        }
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
                  </div>
                )}
                {node.type === 'gen-image' &&
                  !node.isMasking &&
                  node.maskContent &&
                  node.maskingImageUrl === imgUrl && (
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
                {node.type === 'gen-image' &&
                  node.isMasking &&
                  node.maskingImageUrl === imgUrl &&
                  node.maskingImageDimensions && (
                    <MaskEditor
                      nodeId={node.id}
                      imageUrl={node.maskingImageUrl}
                      imageDimensions={node.maskingImageDimensions}
                      isActive={node.isMasking}
                      isPerformanceMode={isPerformanceMode}
                      onClose={() => {
                        setNodes((prev) =>
                          prev.map((n) => (n.id === node.id ? { ...n, isMasking: false } : n)),
                        );
                      }}
                      onSave={(maskDataUrl) => {
                        console.log('蒙版已保存', maskDataUrl);
                      }}
                      onUpdateNode={(nodeId, updates) => {
                        setNodes((prev) =>
                          prev.map((n) => (n.id === nodeId ? { ...n, ...updates } : n)),
                        );
                      }}
                      theme={theme}
                      view={view}
                      maskContent={node.maskContent}
                    />
                  )}
              </div>
            );
          })}
        </div>
      );
    }

    return (
      <img
        src={primaryPreviewUrl}
        className="max-w-full max-h-full w-auto h-auto object-contain bg-black"
        draggable={false}
        style={{
          imageRendering: view.zoom < 1 ? 'crisp-edges' : 'auto',
          WebkitFontSmoothing: 'antialiased',
        }}
        onLoad={(e) => fitImageToContainer(e.currentTarget)}
      />
    );
  };

  return (
    <div className="flex flex-col h-full pointer-events-auto">
      <div
        className={`flex items-center justify-between px-3 py-2 border-b text-xs font-semibold ${
          theme === 'dark' ? 'border-zinc-800 text-zinc-200' : 'border-zinc-200 text-zinc-700'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <Maximize2 size={13} className="text-blue-500" />
          <span>预览</span>
        </div>
        <span className="text-[10px] text-zinc-500">
          {hasMediaContent
            ? hasVideo
              ? '视频预览'
              : isMultiImage
                ? `${allPreviewImages.length}张图片`
                : '图片预览'
            : hasTextContent
              ? '文字预览'
              : '空预览'}
        </span>
      </div>

      <div className="flex-1 flex flex-col p-2 gap-2 min-h-0">
        {hasContent ? (
          <div
            className={`flex flex-1 min-h-0 gap-2 ${hasMediaContent && hasTextContent ? 'flex-col' : ''}`}
          >
            {hasMediaContent ? (
              <div
                className={`relative ${hasTextContent ? 'flex-[3]' : 'flex-1'} rounded-lg overflow-hidden flex items-center justify-center min-h-0 ${
                  theme === 'dark' ? 'bg-zinc-900' : 'bg-zinc-100'
                }`}
                onContextMenu={(e) => {
                  if (!primaryPreviewUrl) return;
                  handlePreviewRightClick(e, {
                    url: primaryPreviewUrl,
                    type: node.previewType || (isVideoUrl(primaryPreviewUrl) ? 'video' : 'image'),
                    sourceNode: node,
                  });
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  if (!primaryPreviewUrl) return;
                  setLightboxItem({
                    url: primaryPreviewUrl,
                    type: node.previewType || (isVideoUrl(primaryPreviewUrl) ? 'video' : 'image'),
                  });
                }}
              >
                {renderMediaContent()}
              </div>
            ) : null}

            {hasTextContent ? (
              <div
                className={`rounded-lg border p-3 min-h-0 ${hasMediaContent ? 'h-32' : 'flex-1'} ${
                  theme === 'dark'
                    ? 'bg-zinc-900 border-zinc-800 text-zinc-200'
                    : 'bg-white border-zinc-200 text-zinc-800'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-2 text-[11px] font-medium text-zinc-500">
                  <FileText size={12} />
                  <span>文字内容</span>
                </div>
                <pre className="whitespace-pre-wrap break-words text-xs leading-5 overflow-y-auto h-full m-0 font-sans">
                  {previewText}
                </pre>
              </div>
            ) : null}
          </div>
        ) : (
          <div
            className={`relative flex-1 rounded-lg overflow-hidden flex items-center justify-center min-h-0 ${
              theme === 'dark' ? 'bg-zinc-900' : 'bg-zinc-100'
            }`}
          >
            <div className="flex flex-col items-center justify-center text-[11px] text-zinc-500">
              <ImageIcon className="w-6 h-6 mb-1 text-zinc-400" />
              <span>连接文字、图片或视频节点</span>
              <span>预览会自动显示上游输出</span>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 text-[11px]">
          <button
            className={`flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded border ${
              theme === 'dark'
                ? 'border-zinc-700 text-zinc-200 hover:bg-zinc-800'
                : 'border-zinc-300 text-zinc-700 hover:bg-zinc-100'
            }`}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={async () => {
              if (previewMode === 'text') {
                if (!previewText) return;
                try {
                  await navigator.clipboard.writeText(previewText);
                } catch {
                  // ignore
                }
                return;
              }
              if (!primaryPreviewUrl) return;
              try {
                await navigator.clipboard.writeText(primaryPreviewUrl);
              } catch {
                // ignore
              }
            }}
          >
            <CopyPlus size={13} />
            {previewMode === 'text' ? '复制内容' : '复制链接'}
          </button>

          <button
            className={`flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded border ${
              theme === 'dark'
                ? 'border-zinc-700 text-zinc-200 hover:bg-zinc-800'
                : 'border-zinc-300 text-zinc-700 hover:bg-zinc-100'
            }`}
            onMouseDown={(e) => e.stopPropagation()}
            type="button"
            onClick={async () => {
              if (previewMode === 'text') {
                sendTextToCanvas();
                return;
              }
              await sendMediaToCanvas();
            }}
          >
            <ArrowRightSquare size={13} />
            发送到画布
          </button>

          <button
            className={`flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded border ${
              theme === 'dark'
                ? 'border-zinc-700 text-zinc-200 hover:bg-zinc-800'
                : 'border-zinc-300 text-zinc-700 hover:bg-zinc-100'
            }`}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={sendToChat}
          >
            <MessageSquare size={13} />
            发送到对话
          </button>
        </div>
      </div>
    </div>
  );
};
