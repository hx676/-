import React from 'react';
import {
  Download,
  FolderOpen,
  History,
  Layout,
  MessageSquare,
  MousePointer2,
  Save,
  Users,
} from '../../constants/icons';

type SidebarProps = {
  theme: string;
  activeTool: string;
  setActiveTool: (value: string) => void;
  historyOpen: boolean;
  setHistoryOpen: (value: boolean) => void;
  charactersOpen: boolean;
  setCharactersOpen: (value: boolean) => void;
  isChatOpen: boolean;
  setIsChatOpen: (value: boolean) => void;
  onAutoArrangeNodes: () => void;
  onSaveProject: () => void;
  onLoadProject: () => void;
  onImportWorkflow: () => void;
};

export const Sidebar = ({
  theme,
  activeTool,
  setActiveTool,
  historyOpen,
  setHistoryOpen,
  charactersOpen,
  setCharactersOpen,
  isChatOpen,
  setIsChatOpen,
  onAutoArrangeNodes,
  onSaveProject,
  onLoadProject,
  onImportWorkflow,
}: SidebarProps) => (
  <div
    className={`w-14 border-r flex flex-col items-center py-3 gap-3 z-40 shrink-0 transition-colors duration-300 ${
      theme === 'dark' ? 'bg-[#09090b] border-zinc-800' : 'bg-white border-zinc-200'
    }`}
  >
    <button
      onClick={onAutoArrangeNodes}
      className={`p-2.5 rounded-lg transition-all mb-2 ${
        theme === 'dark'
          ? 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800'
          : 'text-zinc-500 hover:text-zinc-800 hover:bg-zinc-200'
      }`}
      title="自动整理节点（对齐、排列、去除堆叠）"
    >
      <Layout size={18} />
    </button>
    {[
      { id: 'select', icon: MousePointer2 },
      { id: 'history', icon: History },
      { id: 'characters', icon: Users },
    ].map((tool) => (
      <button
        key={tool.id}
        onClick={() => {
          setActiveTool(tool.id);
          if (tool.id === 'history') setHistoryOpen(!historyOpen);
          if (tool.id === 'characters') setCharactersOpen(!charactersOpen);
        }}
        className={`p-2.5 rounded-lg transition-all ${
          activeTool === tool.id
            ? theme === 'dark'
              ? 'bg-zinc-800 text-white'
              : 'bg-zinc-200 text-zinc-900'
            : theme === 'dark'
              ? 'text-zinc-500 hover:text-zinc-300'
              : 'text-zinc-500 hover:text-zinc-800'
        }`}
      >
        <tool.icon size={18} />
      </button>
    ))}
    <div className="flex-1"></div>
    <button
      onClick={() => setIsChatOpen(!isChatOpen)}
      className={`p-2.5 rounded-lg transition-all mb-2 ${
        isChatOpen
          ? 'bg-blue-600 text-white'
          : theme === 'dark'
            ? 'text-zinc-500 hover:text-zinc-300'
            : 'text-zinc-500 hover:text-zinc-800'
      }`}
      title="AI 对话"
    >
      <MessageSquare size={18} />
    </button>
    {/* 功能5：保存和加载按钮 */}
    <button
      onClick={onSaveProject}
      className={`p-2.5 rounded-lg transition-all ${
        theme === 'dark'
          ? 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800'
          : 'text-zinc-500 hover:text-zinc-800 hover:bg-zinc-200'
      }`}
      title="保存项目"
    >
      <Save size={18} />
    </button>
    <button
      onClick={onLoadProject}
      className={`p-2.5 rounded-lg transition-all mb-2 ${
        theme === 'dark'
          ? 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800'
          : 'text-zinc-500 hover:text-zinc-800 hover:bg-zinc-200'
      }`}
      title="加载项目"
    >
      <FolderOpen size={18} />
    </button>
    <button
      onClick={onImportWorkflow}
      className={`p-2.5 rounded-lg transition-all mb-2 ${
        theme === 'dark'
          ? 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800'
          : 'text-zinc-500 hover:text-zinc-800 hover:bg-zinc-200'
      }`}
      title="导入工作流"
    >
      <Download size={18} />
    </button>
  </div>
);
