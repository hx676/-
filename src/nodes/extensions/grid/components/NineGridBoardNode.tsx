import { Grid3X3, ImagePlus, LayoutPanelTop, Maximize2 } from 'lucide-react';
import type { GraphNodeByType } from '../../../../domains/types/graphTypes';
import type { NineGridBoardSettings } from '../../../types';

type NodeAction = (...args: unknown[]) => void;

type NineGridBoardNodeProps = {
  node: GraphNodeByType<'nine-grid-board'>;
  theme: string;
  connectedImages: string[];
  updateNodeSettings: (nodeId: string, updates: Partial<NineGridBoardSettings>) => void;
  addNode: NodeAction;
  setLightboxItem: NodeAction;
  setLightboxOpen: (value: boolean) => void;
};

const DEFAULT_TILE_SIZE = 240;
const DEFAULT_GAP = 16;

const loadImage = (url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`加载图片失败: ${url}`));
    img.src = url;
  });

const drawCoverImage = (
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
) => {
  const sourceRatio = img.naturalWidth / img.naturalHeight;
  const targetRatio = dw / dh;

  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (sourceRatio > targetRatio) {
    sw = img.naturalHeight * targetRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / targetRatio;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
};

const composeNineGridBoard = async (
  imageUrls: string[],
  options: { title: string; tileSize: number; gap: number },
) => {
  const urls = imageUrls.filter(Boolean).slice(0, 9);
  if (urls.length === 0) {
    throw new Error('没有可用于拼板的图片');
  }

  const loadedImages = await Promise.all(urls.map((url) => loadImage(url)));
  const firstImage = loadedImages[0];
  const ratio =
    firstImage?.naturalWidth && firstImage?.naturalHeight
      ? firstImage.naturalWidth / firstImage.naturalHeight
      : 16 / 9;
  const safeRatio = ratio > 0 ? Math.min(Math.max(ratio, 0.56), 1.8) : 16 / 9;

  const cols = 3;
  const rows = 3;
  const tileWidth = options.tileSize;
  const tileHeight = Math.round(tileWidth / safeRatio);
  const gap = options.gap;
  const padding = 24;
  const titleHeight = options.title ? 54 : 20;
  const boardWidth = padding * 2 + cols * tileWidth + (cols - 1) * gap;
  const boardHeight = padding * 2 + titleHeight + rows * tileHeight + (rows - 1) * gap;

  const canvas = document.createElement('canvas');
  canvas.width = boardWidth;
  canvas.height = boardHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('无法创建拼板画布');
  }

  ctx.fillStyle = '#0b1020';
  ctx.fillRect(0, 0, boardWidth, boardHeight);

  if (options.title) {
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 24px "Microsoft YaHei", sans-serif';
    ctx.fillText(options.title, padding, padding + 18);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '400 12px "Microsoft YaHei", sans-serif';
    ctx.fillText(`九宫格拼板 · ${urls.length} 张`, padding, padding + 40);
  }

  const gridTop = padding + titleHeight;
  loadedImages.forEach((img, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = padding + col * (tileWidth + gap);
    const y = gridTop + row * (tileHeight + gap);

    ctx.fillStyle = '#111827';
    ctx.fillRect(x, y, tileWidth, tileHeight);
    drawCoverImage(ctx, img, x, y, tileWidth, tileHeight);

    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, tileWidth, tileHeight);

    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(x + 10, y + 10, 48, 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 12px "Microsoft YaHei", sans-serif';
    ctx.fillText(`格${index + 1}`, x + 22, y + 26);
  });

  for (let index = loadedImages.length; index < 9; index += 1) {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = padding + col * (tileWidth + gap);
    const y = gridTop + row * (tileHeight + gap);

    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(x, y, tileWidth, tileHeight);
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.setLineDash([8, 8]);
    ctx.strokeRect(x, y, tileWidth, tileHeight);
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '500 14px "Microsoft YaHei", sans-serif';
    ctx.fillText(`空白格 ${index + 1}`, x + 18, y + 32);
  }

  return canvas.toDataURL('image/png');
};

export const NineGridBoardNode = ({
  node,
  theme,
  connectedImages,
  updateNodeSettings,
  addNode,
  setLightboxItem,
  setLightboxOpen,
}: NineGridBoardNodeProps) => {
  const sourceImages = connectedImages.filter(Boolean).slice(0, 9);
  const boardUrl = node.settings?.imageUrl || node.settings?.imageUrls?.[0] || '';
  const tileSize = node.settings?.tileSize || DEFAULT_TILE_SIZE;
  const gap = node.settings?.gap || DEFAULT_GAP;
  const title = node.settings?.title || '九宫格拼板';

  const handleCompose = async () => {
    if (sourceImages.length === 0) {
      alert('请先接入九宫格出图节点，或提供至少一张图片');
      return;
    }

    updateNodeSettings(node.id, {
      isComposing: true,
      error: null,
    });

    try {
      const imageUrl = await composeNineGridBoard(sourceImages, {
        title: title.trim(),
        tileSize,
        gap,
      });

      updateNodeSettings(node.id, {
        imageUrl,
        imageUrls: [imageUrl],
        isComposing: false,
        error: null,
        lastComposed: Date.now(),
      });
    } catch (error) {
      updateNodeSettings(node.id, {
        isComposing: false,
        error: error instanceof Error ? error.message : '拼板失败',
      });
    }
  };

  const handleSendToCanvas = () => {
    if (!boardUrl) return;
    const x = (node.x ?? node.position?.x ?? 0) + (node.width || 520) + 140;
    const y = (node.y ?? node.position?.y ?? 0) + 60;
    addNode('input-image', x, y, null, boardUrl);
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
          <LayoutPanelTop size={12} className="text-sky-500" />
          <span>九宫格拼板</span>
        </div>
        <span className="text-[10px] text-zinc-500">{sourceImages.length}/9</span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
        <div className="grid grid-cols-2 gap-2">
          <div className="col-span-2">
            <label className="mb-1 block text-[10px] text-zinc-500">拼板标题</label>
            <input
              value={title}
              onChange={(e) => updateNodeSettings(node.id, { title: e.target.value })}
              className={`w-full rounded border px-2 py-1 text-xs ${
                theme === 'dark'
                  ? 'border-zinc-700 bg-zinc-800 text-zinc-200'
                  : 'border-zinc-300 bg-white text-zinc-800'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] text-zinc-500">单格宽度</label>
            <select
              value={String(tileSize)}
              onChange={(e) => updateNodeSettings(node.id, { tileSize: Number(e.target.value) })}
              className={`w-full rounded border px-2 py-1 text-xs ${
                theme === 'dark'
                  ? 'border-zinc-700 bg-zinc-800 text-zinc-200'
                  : 'border-zinc-300 bg-white text-zinc-800'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <option value="200">200</option>
              <option value="240">240</option>
              <option value="280">280</option>
              <option value="320">320</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[10px] text-zinc-500">格间距</label>
            <select
              value={String(gap)}
              onChange={(e) => updateNodeSettings(node.id, { gap: Number(e.target.value) })}
              className={`w-full rounded border px-2 py-1 text-xs ${
                theme === 'dark'
                  ? 'border-zinc-700 bg-zinc-800 text-zinc-200'
                  : 'border-zinc-300 bg-white text-zinc-800'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <option value="8">8</option>
              <option value="12">12</option>
              <option value="16">16</option>
              <option value="24">24</option>
            </select>
          </div>
        </div>

        <div
          className={`rounded border px-3 py-2 text-[10px] ${
            theme === 'dark'
              ? 'border-zinc-700 bg-zinc-800/60 text-zinc-400'
              : 'border-zinc-200 bg-white text-zinc-500'
          }`}
        >
          当前已接入 {sourceImages.length} 张图片。点击“生成拼板”后会合成为 1
          张大图，并可继续连接到预览或本地保存。
        </div>

        <div
          className={`overflow-hidden rounded-xl border ${
            theme === 'dark' ? 'border-zinc-700 bg-zinc-950/60' : 'border-zinc-200 bg-white'
          }`}
        >
          {boardUrl ? (
            <div className="relative">
              <img
                src={boardUrl}
                alt="nine-grid-board"
                className="block h-auto w-full cursor-pointer object-contain"
                onMouseDown={(e) => e.stopPropagation()}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setLightboxItem({
                    id: `nine-grid-board-${node.id}`,
                    url: boardUrl,
                    type: 'image',
                  });
                  setLightboxOpen(true);
                }}
              />
            </div>
          ) : (
            <div className="flex min-h-60 items-center justify-center px-6 py-10 text-center text-xs text-zinc-400">
              <div className="flex flex-col items-center gap-2">
                <Grid3X3 size={24} />
                <span>还没有生成拼板</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-col gap-2 border-t px-3 py-2">
        <div className="flex items-center gap-2">
          <button
            className={`flex-1 rounded py-2 text-xs font-medium transition-colors ${
              node.settings?.isComposing
                ? 'cursor-not-allowed bg-zinc-400 text-white'
                : 'bg-sky-600 text-white hover:bg-sky-500'
            }`}
            disabled={node.settings?.isComposing}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={handleCompose}
          >
            {node.settings?.isComposing ? '拼板中...' : '生成拼板'}
          </button>
          <button
            className={`rounded border px-3 py-2 text-xs font-medium transition-colors ${
              boardUrl
                ? theme === 'dark'
                  ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                  : 'border-zinc-300 text-zinc-700 hover:bg-zinc-200'
                : 'cursor-not-allowed border-zinc-200 text-zinc-400'
            }`}
            disabled={!boardUrl}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={handleSendToCanvas}
            title="发送到画布"
          >
            <ImagePlus size={12} />
          </button>
          <button
            className={`rounded border px-3 py-2 text-xs font-medium transition-colors ${
              boardUrl
                ? theme === 'dark'
                  ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                  : 'border-zinc-300 text-zinc-700 hover:bg-zinc-200'
                : 'cursor-not-allowed border-zinc-200 text-zinc-400'
            }`}
            disabled={!boardUrl}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => {
              if (!boardUrl) return;
              setLightboxItem({
                id: `nine-grid-board-${node.id}`,
                url: boardUrl,
                type: 'image',
              });
              setLightboxOpen(true);
            }}
            title="放大查看"
          >
            <Maximize2 size={12} />
          </button>
        </div>
        {node.settings?.error ? (
          <div className="text-[10px] text-red-500">{node.settings.error}</div>
        ) : null}
      </div>
    </div>
  );
};
