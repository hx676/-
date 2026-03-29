import type { MouseEvent, RefObject } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Eraser, Undo2 } from 'lucide-react';

// --- MaskVisualFeedback 组件：蒙版视觉反馈层 ---
type MaskVisualFeedbackProps = {
  canvasRef: RefObject<HTMLCanvasElement>;
  isDrawing: boolean;
};

const MaskVisualFeedback = ({ canvasRef, isDrawing }: MaskVisualFeedbackProps) => {
  const [maskUrl, setMaskUrl] = useState('');
  const rafRef = useRef<number | null>(null);

  const updateMask = useCallback(() => {
    if (canvasRef.current) {
      setMaskUrl(canvasRef.current.toDataURL());
    }
  }, [canvasRef]);

  // 初始更新
  useEffect(() => {
    if (!canvasRef.current) return;
    updateMask();
  }, [canvasRef, updateMask]);

  // 仅在绘制时使用 requestAnimationFrame 更新
  useEffect(() => {
    if (!isDrawing) {
      // 绘制结束时更新一次
      updateMask();
      return;
    }

    // 绘制中：使用 requestAnimationFrame 更新
    const animate = () => {
      updateMask();
      if (isDrawing) {
        rafRef.current = requestAnimationFrame(animate);
      }
    };

    rafRef.current = requestAnimationFrame(animate);

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [isDrawing, updateMask]);

  if (!maskUrl) return null;

  return (
    <div
      className="absolute inset-0 pointer-events-none"
      style={{
        background: 'rgba(255, 0, 0, 0.3)',
        mixBlendMode: 'multiply',
        WebkitMaskImage: `url(${maskUrl})`,
        maskImage: `url(${maskUrl})`,
        WebkitMaskSize: '100% 100%',
        maskSize: '100% 100%',
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
      }}
    />
  );
};

type ImageDimensions = {
  w: number;
  h: number;
};

type MaskEditorProps = {
  nodeId: string;
  imageUrl?: string;
  imageDimensions?: ImageDimensions | null;
  isActive: boolean;
  onClose?: () => void;
  onSave?: (maskDataUrl: string) => void;
  theme: string;
  view: { x: number; y: number; zoom: number };
  maskContent?: string | null;
  onUpdateNode?: (nodeId: string, updates: Record<string, unknown>) => void;
  isPerformanceMode?: boolean;
};

// --- MaskEditor 组件：图片标注/局部重绘 ---
export const MaskEditor = ({
  nodeId,
  imageUrl,
  imageDimensions,
  isActive,
  onClose,
  onSave,
  theme,
  view,
  maskContent,
  onUpdateNode,
  isPerformanceMode = false,
}: MaskEditorProps) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const [brushSize, setBrushSize] = useState(30);
  const [isDrawing, setIsDrawing] = useState(false);
  const [history, setHistory] = useState<ImageData[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const maxHistory = 10;

  // 初始化 Canvas
  useEffect(() => {
    if (!isActive || !canvasRef.current || !imageDimensions) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctxRef.current = ctx;

    // 设置 Canvas 尺寸为图片原始分辨率
    canvas.width = imageDimensions.w;
    canvas.height = imageDimensions.h;

    // 清空画布（透明背景）
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 如果有保存的蒙版，恢复它
    if (maskContent) {
      const img = new Image();
      img.onload = () => {
        ctx?.drawImage(img, 0, 0);
        saveToHistory();
      };
      img.src = maskContent;
    } else {
      saveToHistory();
    }
  }, [isActive, imageDimensions, nodeId, maskContent]);

  // 保存当前状态到历史记录
  const saveToHistory = () => {
    if (!canvasRef.current || !ctxRef.current) return;
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!ctx) return;
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(imageData);
    if (newHistory.length > maxHistory) {
      newHistory.shift();
    }
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  };

  // 获取鼠标在 Canvas 上的真实像素坐标
  const getCanvasCoordinates = (e: MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return null;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();

    // 使用 getBoundingClientRect 获取 Canvas 在视口中的绝对位置
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // 计算缩放比例（图片原始尺寸 / DOM 显示尺寸）
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    // 映射回真实像素坐标
    return {
      x: Math.round(x * scaleX),
      y: Math.round(y * scaleY),
    };
  };

  // 绘制函数 — 使用 lineTo 连接相邻点，实现连续笔刷
  const draw = (e: MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !canvasRef.current || !ctxRef.current) return;
    const coords = getCanvasCoordinates(e);
    if (!coords) return;

    const ctx = ctxRef.current;
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = '#FFFFFF';
    ctx.fillStyle = '#FFFFFF';
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const lastPoint = lastPointRef.current;
    if (lastPoint) {
      // 连线：从上一个点到当前点
      ctx.beginPath();
      ctx.moveTo(lastPoint.x, lastPoint.y);
      ctx.lineTo(coords.x, coords.y);
      ctx.stroke();
    } else {
      // 第一个点：画一个圆
      ctx.beginPath();
      ctx.arc(coords.x, coords.y, brushSize / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    lastPointRef.current = coords;
  };

  // 鼠标事件处理
  const handleMouseDown = (e: MouseEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return; // 只处理左键
    e.preventDefault();
    e.stopPropagation();
    lastPointRef.current = null; // 重置上一个点
    setIsDrawing(true);
    saveToHistory();
    draw(e);
  };

  const handleMouseMove = (e: MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    e.preventDefault();
    e.stopPropagation();
    draw(e);
  };

  const handleMouseUp = (e: MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDrawing(false);
    lastPointRef.current = null; // 重置，下次笔刷从新位置开始
    saveToHistory();
  };

  // 撤销
  const handleUndo = () => {
    if (historyIndex <= 0 || !canvasRef.current || !ctxRef.current) return;
    const newIndex = historyIndex - 1;
    setHistoryIndex(newIndex);
    const ctx = ctxRef.current;
    ctx.putImageData(history[newIndex], 0, 0);
  };

  // 清空
  const handleClear = () => {
    if (!canvasRef.current || !ctxRef.current) return;
    const ctx = ctxRef.current;
    ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    saveToHistory();
  };

  // 保存蒙版
  const handleSave = () => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const maskDataUrl = canvas.toDataURL('image/png');

    // 更新节点状态
    if (onUpdateNode) {
      onUpdateNode(nodeId, { maskContent: maskDataUrl, isMasking: false });
    }

    if (onSave) onSave(maskDataUrl);
    if (onClose) onClose();
  };

  // 键盘快捷键：Ctrl+Z 撤销
  useEffect(() => {
    if (!isActive) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isActive, historyIndex, history]);

  if (!isActive || !imageUrl || !imageDimensions) return null;

  return (
    <div
      className="absolute inset-0 z-50 pointer-events-auto nodrag nowheel nopan"
      style={{
        mixBlendMode: 'normal',
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onMouseMove={(e) => e.stopPropagation()}
      onMouseUp={(e) => e.stopPropagation()}
    >
      {/* Canvas 层：用于绘制蒙版 */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
        style={{
          opacity: 0.5,
          mixBlendMode: 'multiply',
          cursor: 'crosshair',
          pointerEvents: 'auto',
          imageRendering: 'pixelated',
        }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      />

      {/* 视觉反馈层：半透明红色覆盖 - 使用 Canvas 作为 mask */}
      <MaskVisualFeedback canvasRef={canvasRef} isDrawing={isDrawing} />

      {/* 工具栏 - 底部居中悬浮 */}
      <div
        className={`absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-row items-center gap-4 p-2 rounded-full border ${isPerformanceMode ? '' : 'backdrop-blur-md shadow-xl'} ${theme === 'dark'
          ? 'bg-zinc-900/90 border-zinc-700 text-zinc-200'
          : 'bg-white/90 border-zinc-300 text-zinc-800'
          }`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* 笔刷粗细 */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-medium whitespace-nowrap">笔刷</span>
          <input
            type="range"
            min="10"
            max="100"
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="w-20"
            onMouseDown={(e) => e.stopPropagation()}
          />
          <span className="text-[10px] w-8 text-right whitespace-nowrap">{brushSize}px</span>
        </div>

        {/* 按钮组 */}
        <div className="flex items-center gap-1">
          <button
            onClick={handleUndo}
            disabled={historyIndex <= 0}
            className={`p-1.5 rounded-full transition-colors ${theme === 'dark'
              ? 'hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed'
              : 'hover:bg-zinc-100 disabled:opacity-50 disabled:cursor-not-allowed'
              }`}
            title="撤销 (Ctrl+Z)"
          >
            <Undo2 size={14} />
          </button>
          <button
            onClick={handleClear}
            className={`p-1.5 rounded-full transition-colors ${theme === 'dark' ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
              }`}
            title="清空"
          >
            <Eraser size={14} />
          </button>
          <button
            onClick={handleSave}
            className="p-1.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white transition-colors"
            title="保存/完成"
          >
            <Check size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};
