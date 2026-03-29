import React, { useState, useRef, useEffect } from 'react';
import {
  MOVEMENT_CATEGORIES,
  MOVEMENT_OPTIONS,
  type MovementOption,
} from '../../../../constants/cameraMovementData';
import { Camera, ChevronUp } from 'lucide-react';

interface CameraMovementBarProps {
  theme: string;
  onInsert: (config: Record<string, string>, summary: string) => void;
}

export const CameraMovementBar: React.FC<CameraMovementBarProps> = ({ theme, onInsert }) => {
  // 当前展开的分类分类 key
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  const isDark = theme === 'dark';

  // 点击外部关闭弹窗
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        activeCategory &&
        popupRef.current &&
        !popupRef.current.contains(event.target as Node) &&
        barRef.current &&
        !barRef.current.contains(event.target as Node)
      ) {
        setActiveCategory(null);
      }
    };

    if (activeCategory) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [activeCategory]);

  const handleSelect = (category: string, opt: MovementOption) => {
    const summary = `[${opt.label}]`;
    // 立刻插入这一个胶囊
    onInsert({ [category]: opt.id }, summary);
    // 关闭当前分类下拉框
    setActiveCategory(null);
  };

  return (
    <div
      ref={barRef}
      className={`flex items-start gap-1.5 px-2 py-1.5 border-t w-full ${isDark ? 'border-zinc-800 bg-zinc-950/50' : 'border-zinc-200 bg-zinc-50'}`}
      onMouseDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <div
        className={`flex items-center gap-1 shrink-0 mr-1 pt-[2px] ${isDark ? 'text-orange-400' : 'text-orange-500'}`}
      >
        <Camera size={12} />
        <span className="text-[10px] font-medium hidden sm:inline">快捷运镜:</span>
      </div>

      <div className="flex flex-wrap gap-1 flex-1 relative">
        {(Object.entries(MOVEMENT_CATEGORIES) as [string, string][]).map(([catKey, catName]) => {
          const isActive = activeCategory === catKey;

          return (
            <div key={catKey} className="relative">
              <button
                onClick={() => setActiveCategory(isActive ? null : catKey)}
                className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] whitespace-nowrap transition-colors ${
                  isActive
                    ? isDark
                      ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30'
                      : 'bg-orange-50 text-orange-600 border border-orange-300'
                    : isDark
                      ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 border border-transparent'
                      : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200 border border-transparent'
                }`}
              >
                <span>{catName}</span>
                <ChevronUp
                  size={10}
                  className={`transition-transform duration-200 ${isActive ? 'rotate-180' : ''}`}
                />
              </button>

              {/* Options Popup */}
              {isActive && (
                <div
                  ref={popupRef}
                  className={`absolute bottom-full mb-1 left-0 min-w-[200px] w-max max-w-[280px] rounded-lg shadow-xl border p-2 z-[9999] ${isDark ? 'bg-zinc-900 border-zinc-700' : 'bg-white border-zinc-200'} before:absolute before:-bottom-[5px] before:left-4 before:border-l-[5px] before:border-l-transparent before:border-r-[5px] before:border-r-transparent before:border-t-[5px] ${isDark ? 'before:border-t-zinc-700' : 'before:border-t-zinc-200'}`}
                >
                  <div className="flex flex-wrap gap-1.5">
                    {MOVEMENT_OPTIONS[catKey]?.map((opt: MovementOption) => (
                      <button
                        key={opt.id}
                        onClick={() => handleSelect(catKey, opt)}
                        title={opt.desc}
                        className={`px-2.5 py-1 text-[10px] rounded border transition-all ${
                          isDark
                            ? 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-orange-500/20 hover:border-orange-500/50 hover:text-orange-400'
                            : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:bg-orange-50 hover:border-orange-400 hover:text-orange-600'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
