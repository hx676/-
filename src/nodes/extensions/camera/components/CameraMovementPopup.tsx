import React, { useState } from 'react';
import {
  MOVEMENT_CATEGORIES,
  MOVEMENT_OPTIONS,
  type MovementOption,
} from '../../../../constants/cameraMovementData';
import { Camera, X, Check } from 'lucide-react';

interface CameraMovementPopupProps {
  theme: string;
  onInsert: (config: Record<string, string>, summary: string) => void;
  onClose: () => void;
}

export const CameraMovementPopup: React.FC<CameraMovementPopupProps> = ({
  theme,
  onInsert,
  onClose,
}) => {
  // 存储用户的选择，类型 -> id
  const [selections, setSelections] = useState<Record<string, string>>({});

  const handleSelect = (category: string, opt: MovementOption) => {
    // 单击立刻装填当前运镜（不论之前其它分类有没有选中，都单独作为一个完整的标签插入）
    const tempSelections = { ...selections, [category]: opt.id };
    setSelections(tempSelections);

    const summary = `[${opt.label}]`;
    // 立刻插入这一个胶囊
    onInsert({ [category]: opt.id }, summary);
    // 保留面板依然开启，方便用户继续插入其它胶囊，如果不希望保留，可以在下面添加 onClose()
    // onClose();
  };

  const isDark = theme === 'dark';

  return (
    <div
      className={`absolute bottom-full left-1/2 -translate-x-1/2 mb-4 w-[480px] rounded-xl shadow-2xl border flex flex-col z-[100] overflow-hidden ${isDark ? 'bg-zinc-900 border-zinc-700' : 'bg-white border-zinc-200'} before:absolute before:bottom-[-6px] before:left-1/2 before:-translate-x-1/2 before:border-l-[6px] before:border-l-transparent before:border-r-[6px] before:border-r-transparent before:border-t-[6px] ${isDark ? 'before:border-t-zinc-700' : 'before:border-t-zinc-200'}`}
      onMouseDown={(e) => e.stopPropagation()} // 防止触发节点的拖拽
      onWheel={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div
        className={`flex items-center justify-between px-4 py-3 border-b ${isDark ? 'border-zinc-800' : 'border-zinc-100'}`}
      >
        <div className="flex items-center gap-2">
          <Camera className={`w-4 h-4 ${isDark ? 'text-orange-400' : 'text-orange-500'}`} />
          <span className={`text-sm font-semibold ${isDark ? 'text-zinc-200' : 'text-zinc-800'}`}>
            镜头运镜 (点击立即插入)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onClose}
            className={`p-1.5 rounded-md transition-colors ${isDark ? 'hover:bg-zinc-800 text-zinc-400' : 'hover:bg-zinc-100 text-zinc-500'}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content (Scrollable) */}
      <div className="p-4 overflow-y-auto max-h-[400px] custom-scrollbar flex flex-col gap-6">
        {(Object.entries(MOVEMENT_CATEGORIES) as [string, string][]).map(([catKey, catName]) => (
          <div key={catKey} className="flex flex-col gap-2">
            <div className={`text-xs font-medium ${isDark ? 'text-zinc-500' : 'text-zinc-400'}`}>
              {catName}
            </div>
            <div className="flex flex-wrap gap-2">
              {MOVEMENT_OPTIONS[catKey]?.map((opt: MovementOption) => {
                const isSelected = selections[catKey] === opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() => handleSelect(catKey, opt)}
                    title={opt.desc}
                    className={`px-3 py-1.5 text-[11px] rounded-lg border transition-all ${
                      isDark
                        ? 'bg-zinc-800/50 border-zinc-700/50 text-zinc-300 hover:bg-orange-500/20 hover:border-orange-500 hover:text-orange-400'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:bg-orange-50 hover:border-orange-500 hover:text-orange-600'
                    }`}
                  >
                    <div className="flex flex-col items-center gap-0.5 pointer-events-none">
                      <span>{opt.label}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* 预览区域 */}
      <div
        className={`px-4 py-3 border-t text-[11px] break-words ${isDark ? 'border-zinc-800 bg-zinc-900/50 text-zinc-400' : 'border-zinc-100 bg-zinc-50 text-zinc-500'}`}
      >
        <span className="opacity-70 mr-2">英文提示词预览:</span>
        <span className={`font-mono ${isDark ? 'text-orange-400/80' : 'text-orange-600/80'}`}>
          {Object.values(selections).filter(Boolean).join(', ') || '未选择任何运镜'}
        </span>
      </div>
    </div>
  );
};
