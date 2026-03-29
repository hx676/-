import type { RefObject } from 'react';
import React from 'react';
import { Download, Layers, Moon, Settings, Sun } from '../../constants/icons';
import { Button } from '../Common/Button';

type TopBarProps = {
  theme: string;
  isEditingProjectName: boolean;
  projectName: string;
  setProjectName: (value: string) => void;
  setIsEditingProjectName: (value: boolean) => void;
  projectNameInputRef: RefObject<HTMLInputElement>;
  isPerformanceMode: boolean;
  onTogglePerformanceMode: () => void;
  onBatchDownload: () => void;
  onToggleTheme: () => void;
  onClearCanvas: () => void;
  onOpenSettings: () => void;
};

export const TopBar = ({
  theme,
  isEditingProjectName,
  projectName,
  setProjectName,
  setIsEditingProjectName,
  projectNameInputRef,
  isPerformanceMode,
  onTogglePerformanceMode,
  onBatchDownload,
  onToggleTheme,
  onClearCanvas,
  onOpenSettings,
}: TopBarProps) => (
  <div
    className={`h-12 flex items-center justify-between px-4 z-50 shrink-0 border-b transition-colors duration-300 ${
      theme === 'dark' ? 'bg-[#09090b] border-zinc-800' : 'bg-white border-zinc-200'
    }`}
  >
    <div className="flex items-center gap-3">
      <div className="w-7 h-7 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-md flex items-center justify-center">
        <Layers size={16} className="text-white" />
      </div>
      <span
        className={`font-bold text-sm tracking-wide ${
          theme === 'dark' ? 'text-zinc-200' : 'text-zinc-800'
        }`}
      >
        PAI Canvas
      </span>
      {/* 功能4：项目名称编辑 */}
      {isEditingProjectName ? (
        <input
          ref={projectNameInputRef}
          type="text"
          value={projectName}
          onChange={(e) => setProjectName(e.target.value)}
          onBlur={() => {
            setIsEditingProjectName(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              setIsEditingProjectName(false);
            }
          }}
          className={`ml-2 px-2 py-0.5 text-xs border rounded outline-none ${
            theme === 'dark'
              ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
              : 'bg-white border-zinc-300 text-zinc-800'
          }`}
          style={{ minWidth: '100px', maxWidth: '200px' }}
        />
      ) : (
        <span
          onClick={() => {
            setIsEditingProjectName(true);
            setTimeout(() => projectNameInputRef.current?.focus(), 0);
          }}
          className={`ml-2 text-xs cursor-pointer hover:underline ${
            theme === 'dark' ? 'text-zinc-400' : 'text-zinc-500'
          }`}
          title="点击编辑项目名称"
        >
          {projectName}
        </span>
      )}
    </div>
    <div className="flex items-center gap-2">
      {/* 性能模式开关 */}
      <button
        onClick={onTogglePerformanceMode}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
          isPerformanceMode
            ? theme === 'dark'
              ? 'bg-blue-600 border-blue-500 text-white hover:bg-blue-500'
              : 'bg-blue-500 border-blue-400 text-white hover:bg-blue-600'
            : theme === 'dark'
              ? 'bg-zinc-900 border-zinc-700 text-zinc-200 hover:bg-zinc-800'
              : 'bg-zinc-100 border-zinc-300 text-zinc-700 hover:bg-zinc-200'
        }`}
        title="性能模式：禁用毛玻璃效果和阴影，优化渲染性能"
      >
        <span>⚡</span>
        <span>性能模式</span>
      </button>
      {/* 功能1：下载按钮 */}
      <button
        onClick={onBatchDownload}
        className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
          theme === 'dark'
            ? 'bg-zinc-900 border-zinc-700 text-zinc-200 hover:bg-zinc-800'
            : 'bg-zinc-100 border-zinc-300 text-zinc-700 hover:bg-zinc-200'
        }`}
        title="批量下载选中的图片/视频节点"
      >
        <Download size={14} />
        <span>下载</span>
      </button>
      <button
        onClick={onToggleTheme}
        className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
          theme === 'dark'
            ? 'bg-zinc-900 border-zinc-700 text-zinc-200 hover:bg-zinc-800'
            : 'bg-zinc-100 border-zinc-300 text-zinc-700 hover:bg-zinc-200'
        }`}
        title="切换明暗主题"
      >
        {theme === 'dark' ? (
          <>
            <Sun size={14} className="text-amber-400" />
            <span>亮色</span>
          </>
        ) : (
          <>
            <Moon size={14} className="text-blue-500" />
            <span>暗色</span>
          </>
        )}
      </button>
      <Button variant="ghost" onClick={onClearCanvas}>
        清空
      </Button>
      <Button variant="secondary" icon={Settings} onClick={onOpenSettings}>
        API 设置
      </Button>
    </div>
  </div>
);
