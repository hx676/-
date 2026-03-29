import { Handle, Position } from '@xyflow/react';
import type { GraphNodeByType } from '../../../../domains/types/graphTypes';
import type { CameraSettings } from '../../../types';
import { Camera } from 'lucide-react';
import {
  CAMERAS,
  LENSES,
  FOCAL_LENGTHS,
  APERTURES,
  type CameraOption,
} from '../../../../constants/cameraData';
import { useEffect, useRef, useState } from 'react';

type CameraNodeProps = {
  node: GraphNodeByType<'camera-node'>;
  theme: string;
  updateNodeSettings: (nodeId: string, updates: Partial<CameraSettings>) => void;
};

// 工具组件：选项列表
const OptionCarousel = ({
  options,
  value,
  onChange,
  theme,
  label,
  showType,
}: {
  options: CameraOption[];
  value: string;
  onChange: (val: string) => void;
  theme: string;
  label: string;
  showType?: boolean;
}) => {
  // 性能优化：我们不再渲染几百个DOM元素，而是拦截滚轮事件，手动管理一个虚拟的滚动距离 (yOffset)
  // 根据这个 yOffset，我们实时计算出应该显示哪个选项。
  // options数组固定渲染在画面中，只用 translateY 让它们看起来在无限滚动
  const containerRef = useRef<HTMLDivElement>(null);
  const yOffset = useRef(0);
  const itemHeight = 90; // 加大高度，给上下文字留出充足空间
  const itemsCount = options.length;

  // 动画和状态引用
  const isDragging = useRef(false);
  const startY = useRef(0);
  const startOffset = useRef(0);
  const lastVelocity = useRef(0);
  const requestRef = useRef<number>(0);
  const [renderTick, setRenderTick] = useState(0); // 触发重渲染
  const [containerHeight, setContainerHeight] = useState(200); // 用于自适应节点高度的虚拟渲染极限

  useEffect(() => {
    if (!containerRef.current) return;
    const resizeObserver = new ResizeObserver((entries) => {
      for (let entry of entries) {
        setContainerHeight(entry.contentRect.height);
      }
    });
    resizeObserver.observe(containerRef.current);
    return () => resizeObserver.disconnect();
  }, []);

  // 强制更新当前组件来反映 offset 变化
  const triggerUpdate = () => setRenderTick((t) => t + 1);

  // 惯性滚动引擎
  const animateScroll = () => {
    if (!isDragging.current && Math.abs(lastVelocity.current) > 0.05) {
      yOffset.current += lastVelocity.current;
      lastVelocity.current *= 0.92; // 摩擦力衰减
      triggerUpdate();
      requestRef.current = requestAnimationFrame(animateScroll);
    } else if (!isDragging.current) {
      // 滚动停止后自动吸附到最近的格子
      const targetOffset = Math.round(yOffset.current / itemHeight) * itemHeight;
      if (Math.abs(yOffset.current - targetOffset) > 0.1) {
        const diff = targetOffset - yOffset.current;
        yOffset.current += diff * 0.2; // 缓动吸附
        triggerUpdate();
        requestRef.current = requestAnimationFrame(animateScroll);
      } else {
        yOffset.current = targetOffset;
        triggerUpdate();

        // 停止时，更新外面传递的 value
        updateValueFromOffset(targetOffset);
      }
    }
  };

  const updateValueFromOffset = (offset: number) => {
    // 计算当前处于中心的逻辑索引
    const centerLogicIndex = -Math.round(offset / itemHeight);

    // C++ 风格的正负数取模，保证得到 0 到 (itemsCount - 1) 的正索引
    const realIndex = ((centerLogicIndex % itemsCount) + itemsCount) % itemsCount;

    const opt = options[realIndex];
    if (opt && opt.id !== value) {
      onChange(opt.id);
    }
  };

  // 外部传入值变化时，如果没在操作，就移动过去
  useEffect(() => {
    if (!isDragging.current && Math.abs(lastVelocity.current) < 0.1) {
      const targetIndex = options.findIndex((o) => o.id === value);
      if (targetIndex === -1) return;

      // 寻找最短距离：当前逻辑索引是在哪
      const currentLogicIndex = -Math.round(yOffset.current / itemHeight);

      // 计算需要的下标偏移量
      let destLogicIndex = currentLogicIndex - (currentLogicIndex % itemsCount) + targetIndex;

      // 调整朝向最近的那个同名项走（跨越边界）
      if (destLogicIndex - currentLogicIndex > itemsCount / 2) {
        destLogicIndex -= itemsCount;
      } else if (currentLogicIndex - destLogicIndex > itemsCount / 2) {
        destLogicIndex += itemsCount;
      }

      // 使用平滑动画过渡到目标位置，而不是直接 set
      const targetY = -destLogicIndex * itemHeight;
      const diff = targetY - yOffset.current;

      // 如果差距较大，我们给一个初速度让 animateScroll 接管，或者直接手动做个简单的补间
      if (Math.abs(diff) > 1) {
        lastVelocity.current = diff * 0.1; // 给一个向着目标的速度
        cancelAnimationFrame(requestRef.current);
        requestRef.current = requestAnimationFrame(animateScroll);
      } else {
        yOffset.current = targetY;
        triggerUpdate();
      }
    }
  }, [value, options]);

  // 我们需要用原生 DOM 事件绑定 wheel，并指定 passive: false 才能阻止默认行为
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    // 滚轮事件
    const handleWheelNative = (e: WheelEvent) => {
      e.preventDefault(); // 阻止浏览器默认滚动
      e.stopPropagation();

      // 停止之前的动画
      cancelAnimationFrame(requestRef.current);
      isDragging.current = false;

      // 手残党优化：触控板经常会有小幅度的deltaY
      const dy = e.deltaY;
      yOffset.current -= dy * 0.5; // 根据手感稍微降低滚轮灵敏度

      // 添加瞬时速度并触发惯性
      lastVelocity.current = -dy * 0.1;
      triggerUpdate();

      cancelAnimationFrame(requestRef.current);
      requestRef.current = requestAnimationFrame(animateScroll);
    };

    el.addEventListener('wheel', handleWheelNative, { passive: false });

    return () => {
      el.removeEventListener('wheel', handleWheelNative);
      cancelAnimationFrame(requestRef.current);
    };
  }, []);

  // 拖拽事件支持（顺便支持鼠标按住滑动）
  const handlePointerDown = (e: React.PointerEvent) => {
    isDragging.current = true;
    startY.current = e.clientY;
    startOffset.current = yOffset.current;
    lastVelocity.current = 0;
    cancelAnimationFrame(requestRef.current);

    // 注意：因为要监听全局的 move / up，通常在这里绑定 window 的事件
    // 但为简单起见，可以用 onPointerMove/Up
    if (containerRef.current) {
      containerRef.current.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging.current) return;
    const dy = e.clientY - startY.current;
    yOffset.current = startOffset.current + dy;

    // 计算瞬时速度
    lastVelocity.current = e.movementY;
    triggerUpdate();
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDragging.current) return;
    isDragging.current = false;

    if (containerRef.current) {
      containerRef.current.releasePointerCapture(e.pointerId);
    }

    // 判定是否是"点击"而不是"拖拽"
    const distance = Math.abs(e.clientY - startY.current);
    if (distance < 5 && Math.abs(lastVelocity.current) < 1) {
      // 认为是纯点击
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const centerY = rect.top + rect.height / 2;
        const clickOffset = e.clientY - centerY;

        // 计算目标虚拟索引
        const exactLogicIndex = -yOffset.current / itemHeight;
        const targetLogicIndex = Math.round(exactLogicIndex + clickOffset / itemHeight);

        const realIndex = ((targetLogicIndex % itemsCount) + itemsCount) % itemsCount;
        const opt = options[realIndex];
        if (opt && opt.id !== value) {
          onChange(opt.id);
          return; // 暂缓自动吸附，让外部 value 变化触发的 useEffect 来接管平滑滚动
        }
      }
    }

    cancelAnimationFrame(requestRef.current);
    requestRef.current = requestAnimationFrame(animateScroll);
  };

  // 我们只渲染比视口能盖住稍微多一点的元素（比如渲染两套到三套，但为了简单，直接遍历整个少量的options，通过计算视觉偏移呈现虚拟的错觉）
  const currentLogicIndex = -yOffset.current / itemHeight;

  return (
    <div className="flex-1 flex flex-col items-center relative h-full overflow-hidden select-none">
      {/* 顶部分类标签 */}
      <div
        className={`text-[10px] z-20 mb-1 font-medium tracking-widest ${theme === 'dark' ? 'text-zinc-500' : 'text-zinc-400'}`}
      >
        {label}
      </div>

      {/* 虚拟滚动容器 */}
      <div
        ref={containerRef}
        className="w-full flex-1 relative cursor-grab active:cursor-grabbing overflow-hidden"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {/* 中心瞄准线位置参考点（视觉容器的中心） */}
        <div className="absolute top-1/2 left-0 w-full h-[60px] -translate-y-1/2 pointer-events-none z-0">
          {/* 可选：在中心加上微弱的高亮背景指示器 */}
        </div>

        {options.map((item, index) => {
          // 数学魔法：虚拟计算每个元素应该出现在的位置

          // 这个元素距离当前中心逻辑索引的距离
          let dist = index - (currentLogicIndex % itemsCount);
          if (dist > itemsCount / 2) dist -= itemsCount;
          if (dist < -itemsCount / 2) dist += itemsCount;

          // 其实际应该位于屏幕上的 Y 偏移量（相对于容器中点）
          const topOffset = dist * itemHeight;

          // 判断是否在视图内 (自适应高度计算出的临界值，多预留一个元素高度避免闪烁)
          const threshold = containerHeight / 2 + itemHeight;
          if (topOffset < -threshold || topOffset > threshold) {
            return null; // 超出视口不渲染
          }

          // 是否正处于选中的吸附点范围内
          const isSelected = Math.abs(dist) < 0.5;
          const opacityAdjust = Math.max(0, 1 - Math.abs(dist) * 0.4); // 越偏离中心越透明

          return (
            <div
              key={item.id}
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: '100px', // 稍加宽一些，防止文字折行
                height: `${itemHeight}px`,
                // 核心：使用 translate 将元素摆放到对的位置
                transform: `translate(-50%, calc(-50% + ${topOffset}px)) scale(${isSelected ? 1 : 0.85})`,
                opacity: isSelected ? 1 : opacityAdjust,
                zIndex: isSelected ? 10 : 1,
                cursor: 'pointer',
              }}
              className="flex flex-col items-center justify-center transition-transform duration-75 ease-out"
            >
              {/* 名字在图片上方，为了防止名字把整体撑飞，可以通过绝对定位或灵活间距处理 这里用 flex 但确保总高度在 90px 内 */}
              <div className="h-6 flex items-end justify-center w-full mb-1">
                {isSelected && item.name !== '不指定' && (
                  <span
                    className={`text-[10px] font-medium truncate w-full text-center px-1 leading-tight ${theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'}`}
                  >
                    {item.name}
                  </span>
                )}
                {isSelected && item.name === '不指定' && (
                  <span
                    className={`text-[10px] font-medium truncate w-full text-center px-1 leading-tight ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-600'}`}
                  >
                    {item.name}
                  </span>
                )}
              </div>

              {item.image ? (
                <img
                  src={item.image}
                  alt={item.name}
                  className={`w-12 h-12 object-contain filter ${theme === 'dark' && item.id === 'IMAX Film Camera' ? 'invert' : ''}`} // 有些图片可能是黑色的，暗色模式下反色查看
                />
              ) : (
                <div
                  className={`w-12 h-12 flex items-center justify-center text-xs font-bold rounded-full border-2 ${
                    theme === 'dark'
                      ? 'border-zinc-700 bg-zinc-800 text-zinc-300'
                      : 'border-zinc-300 bg-zinc-100 text-zinc-600'
                  }`}
                >
                  {item.id || 'N/A'}
                </div>
              )}

              {/* 下方辅助信息，给个固定高度占位 */}
              <div className="h-5 flex items-start justify-center w-full mt-1">
                {showType && item.type && isSelected && (
                  <span
                    className={`text-[8px] px-1 py-0.5 rounded leading-none ${
                      theme === 'dark' ? 'bg-zinc-800 text-zinc-400' : 'bg-zinc-200 text-zinc-500'
                    }`}
                  >
                    {item.type}
                  </span>
                )}

                {/* 未选中状态底部的横线 */}
                {!isSelected && item.id !== '' && (
                  <div
                    className={`w-6 h-1 rounded-full ${theme === 'dark' ? 'bg-zinc-700' : 'bg-zinc-300'}`}
                  ></div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 上下遮罩模拟焦距景深/光环立体感 */}
      <div
        className={`absolute top-6 left-0 w-full h-[40px] bg-gradient-to-b ${theme === 'dark' ? 'from-[#1E1E1F] to-transparent' : 'from-white to-transparent'} pointer-events-none z-20`}
      />
      <div
        className={`absolute bottom-0 left-0 w-full h-[30px] bg-gradient-to-t ${theme === 'dark' ? 'from-[#1E1E1F] to-transparent' : 'from-white to-transparent'} pointer-events-none z-20`}
      />
    </div>
  );
};

export const CameraNode = ({ node, theme, updateNodeSettings }: CameraNodeProps) => {
  const currentSettings = node.settings || {};

  // 当选项变化时更新输出 Prompt
  useEffect(() => {
    const parts = [
      currentSettings.camera,
      currentSettings.lens,
      currentSettings.focalLength,
      currentSettings.aperture,
    ].filter(Boolean);

    const newOutputPrompt = parts.join(', ');

    if (currentSettings.outputPrompt !== newOutputPrompt) {
      updateNodeSettings(node.id, { outputPrompt: newOutputPrompt });
    }
  }, [
    currentSettings.camera,
    currentSettings.lens,
    currentSettings.focalLength,
    currentSettings.aperture,
    node.id,
    updateNodeSettings,
    currentSettings.outputPrompt,
  ]);

  return (
    <div className="p-3 w-full h-full relative cursor-default overflow-hidden rounded-md flex flex-col">
      {/* 头部信息 */}
      <div
        className={`flex shrink-0 items-center gap-1.5 mb-2 text-xs font-semibold ${theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'}`}
      >
        <Camera size={14} className="text-zinc-400" />
        <span>摄影机控制</span>
        <div className="ml-auto flex items-center gap-2">
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full border ${
              theme === 'dark'
                ? 'bg-zinc-800 border-zinc-700 text-zinc-400'
                : 'bg-zinc-100 border-zinc-200 text-zinc-500'
            }`}
          >
            自动转换提示词
          </span>
        </div>
      </div>

      {/* 提示词展示区 */}
      {currentSettings.outputPrompt && (
        <div
          className={`shrink-0 text-[10px] px-2.5 py-1.5 rounded-md mb-1 font-mono tracking-tight leading-relaxed break-words ${theme === 'dark' ? 'bg-zinc-800/80 text-zinc-300 border border-zinc-700/50' : 'bg-zinc-100 text-zinc-600 border border-zinc-200'}`}
        >
          <span className="opacity-50 select-none mr-1">Prompt:</span>
          {currentSettings.outputPrompt}
        </div>
      )}

      {/* 轮播选择区 */}
      <div className="flex gap-4 items-stretch justify-between mt-2 pt-2 flex-1 min-h-0 overflow-hidden rounded-md relative">
        <OptionCarousel
          label="FILM / DIGITAL"
          theme={theme}
          options={CAMERAS}
          value={currentSettings.camera || ''}
          onChange={(val) => updateNodeSettings(node.id, { camera: val })}
          showType={true}
        />
        <div
          className={`w-px h-full my-auto mx-1 ${theme === 'dark' ? 'bg-zinc-800' : 'bg-zinc-200'}`}
        ></div>
        <OptionCarousel
          label="LENS"
          theme={theme}
          options={LENSES}
          value={currentSettings.lens || ''}
          onChange={(val) => updateNodeSettings(node.id, { lens: val })}
        />
        <div
          className={`w-px h-full my-auto mx-1 ${theme === 'dark' ? 'bg-zinc-800' : 'bg-zinc-200'}`}
        ></div>
        <OptionCarousel
          label="FOCAL LENGTH"
          theme={theme}
          options={FOCAL_LENGTHS}
          value={currentSettings.focalLength || ''}
          onChange={(val) => updateNodeSettings(node.id, { focalLength: val })}
        />
        <div
          className={`w-px h-full my-auto mx-1 ${theme === 'dark' ? 'bg-zinc-800' : 'bg-zinc-200'}`}
        ></div>
        <OptionCarousel
          label="APERTURE"
          theme={theme}
          options={APERTURES}
          value={currentSettings.aperture || ''}
          onChange={(val) => updateNodeSettings(node.id, { aperture: val })}
        />
      </div>

      {/* 输出端 */}
      <Handle
        type="source"
        position={Position.Right}
        id="default"
        className={`w-3 h-3 rounded-full border-2 bg-white ${
          theme === 'dark' ? 'border-zinc-500' : 'border-zinc-400'
        }`}
        style={{ right: '-12px', top: '50%' }}
      />
    </div>
  );
};
