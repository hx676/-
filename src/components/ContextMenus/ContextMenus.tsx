import type { MutableRefObject } from 'react';
import React from 'react';
import {
  ArrowRightSquare,
  CopyPlus,
  LayoutGrid,
  Maximize2,
  MessageSquare,
  Save,
  Scissors,
} from '../../constants/icons';
import type {
  ActiveShotState,
  ContextMenuState,
  FrameContextMenuState,
  HistoryContextMenuState,
  InputImageContextMenuState,
  PreviewContextMenuState,
  SelectionContextMenuState,
} from '../../stores/uiStateStore';
import type { GraphNode } from '../../domains/types/graphTypes';
import { NODE_MENU_ITEMS } from '../../nodes/registry';

type Updater<T> = T | ((prev: T) => T);

type ContextMenusProps = {
  theme: string;
  contextMenu: ContextMenuState;
  setContextMenu: (updater: Updater<ContextMenuState>) => void;
  addNode: (...args: unknown[]) => void;
  historyContextMenu: HistoryContextMenuState;
  setHistoryContextMenu: (updater: Updater<HistoryContextMenuState>) => void;
  sendHistoryToChat: () => void;
  sendHistoryToCanvas: () => void;
  applyHistoryToSelectedNode: () => void;
  activeShot: ActiveShotState;
  updateShot: (...args: unknown[]) => void;
  handleSplitGridFromUrl: (...args: unknown[]) => void;
  selectedNodeId: string | null;
  selectedNodeIds: Set<string>;
  selectedNodeIdsRef: MutableRefObject<Set<string>>;
  frameContextMenu: FrameContextMenuState;
  sendFrameToChat: () => void;
  sendFrameToCanvas: () => void;
  sendFrameToPreview: () => void;
  applyFrameToSelectedNode: () => void;
  previewContextMenu: PreviewContextMenuState;
  closePreviewContextMenu: () => void;
  sendPreviewToChat: () => void;
  sendPreviewToCanvas: () => void;
  inputImageContextMenu: InputImageContextMenuState;
  closeInputImageContextMenu: () => void;
  sendInputImageToChat: () => void;
  nodesMap: Map<string, GraphNode>;
  selectionContextMenu: SelectionContextMenuState;
  setSelectionContextMenu: (updater: Updater<SelectionContextMenuState>) => void;
  handleSaveSelectedWorkflow: () => void;
  handleExportCanvasPng: () => void;
  sendHistoryToPreview: () => void;
};

const MENU_MARGIN = 8;

const clampMenuOffset = (value: number, width: number) => {
  if (typeof window === 'undefined') return value;
  const min = MENU_MARGIN;
  const max = Math.max(MENU_MARGIN, window.innerWidth - width - MENU_MARGIN);
  return Math.min(Math.max(value, min), max);
};

const getCanvasContextMenuStyle = (x: number, y: number) => {
  if (typeof window === 'undefined') {
    return {
      left: x,
      top: y,
      maxHeight: `calc(100vh - ${MENU_MARGIN * 2}px)`,
      overflowY: 'auto' as const,
    };
  }

  const estimatedVisibleHeight = 320;
  const top = Math.min(
    Math.max(y, MENU_MARGIN),
    Math.max(MENU_MARGIN, window.innerHeight - estimatedVisibleHeight),
  );
  const maxHeight = Math.max(160, window.innerHeight - top - MENU_MARGIN);

  return {
    left: clampMenuOffset(x, 160),
    top,
    maxHeight: `${maxHeight}px`,
    overflowY: 'auto' as const,
  };
};

export const ContextMenus = ({
  theme,
  contextMenu,
  setContextMenu,
  addNode,
  historyContextMenu,
  setHistoryContextMenu,
  sendHistoryToChat,
  sendHistoryToCanvas,
  applyHistoryToSelectedNode,
  activeShot,
  updateShot,
  handleSplitGridFromUrl,
  selectedNodeId,
  selectedNodeIds,
  selectedNodeIdsRef,
  frameContextMenu,
  sendFrameToChat,
  sendFrameToCanvas,
  sendFrameToPreview,
  applyFrameToSelectedNode,
  previewContextMenu,
  closePreviewContextMenu,
  sendPreviewToChat,
  sendPreviewToCanvas,
  inputImageContextMenu,
  closeInputImageContextMenu,
  sendInputImageToChat,
  nodesMap,
  selectionContextMenu,
  setSelectionContextMenu,
  handleSaveSelectedWorkflow,
  handleExportCanvasPng,
  sendHistoryToPreview,
}: ContextMenusProps) => (
  <>
    {contextMenu.visible && (
      <div
        className={`fixed z-50 w-40 rounded-lg shadow-xl border ${
          theme === 'dark' ? 'bg-[#18181b] border-zinc-800' : 'bg-white border-zinc-200'
        }`}
        data-testid="canvas-context-menu"
        style={getCanvasContextMenuStyle(contextMenu.x, contextMenu.y)}
        onMouseLeave={() => setContextMenu((prev) => ({ ...prev, visible: false }))}
      >
        <div className="p-1">
          {NODE_MENU_ITEMS.map((item) => (
            <button
              key={item.type}
              className={`w-full text-left px-3 py-2 text-xs rounded transition-colors ${
                theme === 'dark'
                  ? 'text-zinc-300 hover:bg-zinc-800'
                  : 'text-zinc-700 hover:bg-zinc-100'
              }`}
              data-testid={`canvas-add-node-${item.type}`}
              onClick={() =>
                addNode(
                  item.type,
                  contextMenu.worldX,
                  contextMenu.worldY,
                  contextMenu.sourceNodeId,
                  undefined,
                  undefined,
                  contextMenu.targetNodeId,
                  contextMenu.inputType,
                )
              }
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    )}

    {historyContextMenu.visible && (
      <div
        className={`fixed z-[100] w-48 rounded-lg shadow-2xl py-1 animate-in fade-in duration-100 border ${
          theme === 'dark' ? 'bg-[#18181b] border-zinc-700' : 'bg-white border-zinc-200'
        }`}
        data-testid="history-context-menu"
        style={{ left: historyContextMenu.x, top: historyContextMenu.y }}
      >
        <div
          className={`px-3 py-1.5 text-[10px] font-medium border-b mb-1 ${
            theme === 'dark' ? 'text-zinc-500 border-zinc-800' : 'text-zinc-500 border-zinc-200'
          }`}
        >
          操作
        </div>
        <button
          className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors ${
            theme === 'dark' ? 'text-zinc-300 hover:bg-zinc-800' : 'text-zinc-700 hover:bg-zinc-100'
          }`}
          data-testid="history-menu-send-chat"
          onClick={sendHistoryToChat}
        >
          <MessageSquare size={14} className="text-purple-500" /> 发送到当前对话
        </button>
        <button
          className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors ${
            theme === 'dark' ? 'text-zinc-300 hover:bg-zinc-800' : 'text-zinc-700 hover:bg-zinc-100'
          }`}
          data-testid="history-menu-send-canvas"
          onClick={sendHistoryToCanvas}
        >
          <CopyPlus size={14} className="text-blue-500" /> 发送到画布
        </button>
        <button
          className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors ${
            theme === 'dark' ? 'text-zinc-300 hover:bg-zinc-800' : 'text-zinc-700 hover:bg-zinc-100'
          }`}
          data-testid="history-menu-send-preview"
          onClick={sendHistoryToPreview}
        >
          <Maximize2 size={14} className="text-emerald-500" /> 发送到预览窗口
        </button>
        {/* 拓展图片功能已移除 */}
        <button
          className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors ${
            theme === 'dark' ? 'text-zinc-300 hover:bg-zinc-800' : 'text-zinc-700 hover:bg-zinc-100'
          }`}
          data-testid="history-menu-apply-selected"
          onClick={applyHistoryToSelectedNode}
        >
          <ArrowRightSquare
            size={14}
            className={selectedNodeId ? 'text-green-500' : 'text-zinc-400'}
          />{' '}
          应用到选中节点
        </button>
        <button
          className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors ${
            theme === 'dark' ? 'text-zinc-300 hover:bg-zinc-800' : 'text-zinc-700 hover:bg-zinc-100'
          }`}
          data-testid="history-menu-send-storyboard"
          onClick={() => {
            const item = historyContextMenu.item;
            if (!item?.url) return;

            if (activeShot.nodeId && activeShot.shotId) {
              // 发送到选中的分镜
              updateShot(activeShot.nodeId, activeShot.shotId, { image_url: item.url });
              // 可选：添加一个小提示或动画
            } else {
              alert('请先点击分镜表中的某一行使其处于选中状态');
            }
            setHistoryContextMenu({ visible: false, x: 0, y: 0, worldX: 0, worldY: 0, item: null });
          }}
        >
          <LayoutGrid
            size={14}
            className={activeShot.nodeId && activeShot.shotId ? 'text-orange-500' : 'text-zinc-400'}
          />{' '}
          发送到当前分镜
        </button>
        <button
          className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors ${
            theme === 'dark' ? 'text-zinc-300 hover:bg-zinc-800' : 'text-zinc-700 hover:bg-zinc-100'
          }`}
          data-testid="history-menu-split-grid"
          onClick={() => {
            const item = historyContextMenu.item;
            if (item?.url) {
              // 将九宫格切割结果推到历史卡片右侧，避免遮挡列表
              const startX = (historyContextMenu.worldX || 0) + 340; // 侧边栏约 320px，再留 20px 间距
              const startY = historyContextMenu.worldY || 0;
              handleSplitGridFromUrl(item.url, { originX: startX, originY: startY });
            }
            setHistoryContextMenu({ visible: false, x: 0, y: 0, worldX: 0, worldY: 0, item: null });
          }}
        >
          <Scissors size={14} className="text-blue-500" /> 九宫格裁切
        </button>
      </div>
    )}

    {frameContextMenu.visible && (
      <div
        className={`fixed z-[110] w-48 rounded-lg shadow-2xl py-1 animate-in fade-in duration-100 border ${
          theme === 'dark' ? 'bg-[#18181b] border-zinc-700' : 'bg-white border-zinc-200'
        }`}
        data-testid="frame-context-menu"
        style={{ left: frameContextMenu.x, top: frameContextMenu.y }}
      >
        <div
          className={`px-3 py-1.5 text-[10px] font-medium border-b mb-1 ${
            theme === 'dark' ? 'text-zinc-500 border-zinc-800' : 'text-zinc-500 border-zinc-200'
          }`}
        >
          操作
        </div>
        <button
          className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors ${
            theme === 'dark' ? 'text-zinc-300 hover:bg-zinc-800' : 'text-zinc-700 hover:bg-zinc-100'
          }`}
          data-testid="frame-menu-send-chat"
          onClick={sendFrameToChat}
        >
          <MessageSquare size={14} className="text-purple-500" /> 发送到当前对话
        </button>
        <button
          className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors ${
            theme === 'dark' ? 'text-zinc-300 hover:bg-zinc-800' : 'text-zinc-700 hover:bg-zinc-100'
          }`}
          data-testid="frame-menu-send-canvas"
          onClick={sendFrameToCanvas}
        >
          <CopyPlus size={14} className="text-blue-500" /> 发送到画布
        </button>
        <button
          className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors ${
            theme === 'dark' ? 'text-zinc-300 hover:bg-zinc-800' : 'text-zinc-700 hover:bg-zinc-100'
          }`}
          data-testid="frame-menu-send-preview"
          onClick={sendFrameToPreview}
        >
          <Maximize2 size={14} className="text-emerald-500" /> 发送到预览窗口
        </button>
        <button
          className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors ${
            theme === 'dark' ? 'text-zinc-300 hover:bg-zinc-800' : 'text-zinc-700 hover:bg-zinc-100'
          }`}
          data-testid="frame-menu-apply-selected"
          onClick={applyFrameToSelectedNode}
        >
          <ArrowRightSquare
            size={14}
            className={selectedNodeId ? 'text-green-500' : 'text-zinc-400'}
          />{' '}
          应用到选中节点
        </button>
      </div>
    )}

    {previewContextMenu.visible && (
      <div
        className={`fixed z-[110] w-48 rounded-lg shadow-2xl py-1 animate-in fade-in duration-100 border ${
          theme === 'dark' ? 'bg-[#18181b] border-zinc-700' : 'bg-white border-zinc-200'
        }`}
        data-testid="preview-context-menu"
        style={{ left: previewContextMenu.x, top: previewContextMenu.y }}
        onMouseLeave={closePreviewContextMenu}
      >
        <div
          className={`px-3 py-1.5 text-[10px] font-medium border-b mb-1 ${
            theme === 'dark' ? 'text-zinc-500 border-zinc-800' : 'text-zinc-500 border-zinc-200'
          }`}
        >
          操作
        </div>
        <button
          className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors ${
            theme === 'dark' ? 'text-zinc-300 hover:bg-zinc-800' : 'text-zinc-700 hover:bg-zinc-100'
          }`}
          data-testid="preview-menu-send-chat"
          onClick={sendPreviewToChat}
        >
          <MessageSquare size={14} className="text-purple-500" /> 发送到当前对话
        </button>
        <button
          className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors ${
            theme === 'dark' ? 'text-zinc-300 hover:bg-zinc-800' : 'text-zinc-700 hover:bg-zinc-100'
          }`}
          data-testid="preview-menu-send-canvas"
          onClick={sendPreviewToCanvas}
        >
          <CopyPlus size={14} className="text-blue-500" /> 发送到画布
        </button>
        <button
          className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors ${
            theme === 'dark' ? 'text-zinc-300 hover:bg-zinc-800' : 'text-zinc-700 hover:bg-zinc-100'
          }`}
          data-testid="preview-menu-split-grid"
          onClick={() => {
            const item = previewContextMenu.item;
            if (item?.url) {
              // 检查是否有框选的节点，且数量正好是9个
              const currentSelectedIds = selectedNodeIdsRef.current;
              const hasSelectedNodes = currentSelectedIds && currentSelectedIds.size === 9;

              if (hasSelectedNodes) {
                // 替换模式：直接替换已选中的9个节点
                handleSplitGridFromUrl(item.url, { replaceSelected: true });
              } else {
                // 创建新节点模式：在源节点旁边创建
                const source = item.sourceNode;
                const originX = source ? source.x + source.width + 20 : undefined;
                const originY = source ? source.y : undefined;
                handleSplitGridFromUrl(item.url, { originX, originY });
              }
            }
            closePreviewContextMenu();
          }}
        >
          <Scissors size={14} className="text-blue-500" /> 九宫格裁切
        </button>
      </div>
    )}

    {inputImageContextMenu.visible && (
      <div
        className={`fixed z-[110] w-48 rounded-lg shadow-2xl py-1 animate-in fade-in duration-100 border ${
          theme === 'dark' ? 'bg-[#18181b] border-zinc-700' : 'bg-white border-zinc-200'
        }`}
        data-testid="input-image-context-menu"
        style={{ left: inputImageContextMenu.x, top: inputImageContextMenu.y }}
        onMouseLeave={closeInputImageContextMenu}
      >
        <div
          className={`px-3 py-1.5 text-[10px] font-medium border-b mb-1 ${
            theme === 'dark' ? 'text-zinc-500 border-zinc-800' : 'text-zinc-500 border-zinc-200'
          }`}
        >
          操作
        </div>
        <button
          className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors ${
            theme === 'dark' ? 'text-zinc-300 hover:bg-zinc-800' : 'text-zinc-700 hover:bg-zinc-100'
          }`}
          data-testid="input-image-menu-send-chat"
          onClick={sendInputImageToChat}
        >
          <MessageSquare size={14} className="text-purple-500" /> 发送到当前对话
        </button>
        <button
          className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors ${
            theme === 'dark' ? 'text-zinc-300 hover:bg-zinc-800' : 'text-zinc-700 hover:bg-zinc-100'
          }`}
          data-testid="input-image-menu-split-grid"
          onClick={() => {
            const nodeId = inputImageContextMenu.nodeId;
            const node = nodesMap.get(nodeId);
            if (!node || !node.content) return;

            // 检查是否有框选的节点，且数量正好是9个
            const currentSelectedIds = selectedNodeIdsRef.current;
            const hasSelectedNodes = currentSelectedIds && currentSelectedIds.size === 9;

            if (hasSelectedNodes) {
              // 替换模式：直接替换已选中的9个节点
              handleSplitGridFromUrl(node.content, { replaceSelected: true });
            } else {
              // 创建新节点模式：在源节点旁边创建
              const originX = node.x + node.width + 20;
              const originY = node.y;
              handleSplitGridFromUrl(node.content, { originX, originY });
            }
            closeInputImageContextMenu();
          }}
        >
          <Scissors size={14} className="text-blue-500" /> 九宫格裁切
        </button>
      </div>
    )}

    {/* 框选节点右键菜单 */}
    {selectionContextMenu.visible && (
      <div
        className={`fixed z-[120] w-52 rounded-lg shadow-2xl py-1 animate-in fade-in duration-100 border ${
          theme === 'dark' ? 'bg-[#18181b] border-zinc-700' : 'bg-white border-zinc-200'
        }`}
        data-testid="selection-context-menu"
        style={{ left: selectionContextMenu.x, top: selectionContextMenu.y }}
        onMouseLeave={() => setSelectionContextMenu({ visible: false, x: 0, y: 0 })}
      >
        <div
          className={`px-3 py-1.5 text-[10px] font-medium border-b mb-1 ${
            theme === 'dark' ? 'text-zinc-500 border-zinc-800' : 'text-zinc-500 border-zinc-200'
          }`}
        >
          选中 {selectedNodeIds.size > 0 ? selectedNodeIds.size : selectedNodeId ? 1 : 0} 个节点
        </div>
        <button
          className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors ${
            theme === 'dark' ? 'text-zinc-300 hover:bg-zinc-800' : 'text-zinc-700 hover:bg-zinc-100'
          }`}
          onClick={() => {
            setSelectionContextMenu({ visible: false, x: 0, y: 0 });
            handleExportCanvasPng();
          }}
        >
          <Maximize2 size={14} className="text-emerald-500" /> {'\u5bfc\u51fa\u6574\u9875 PNG'}
        </button>
        <button
          className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors ${
            theme === 'dark' ? 'text-zinc-300 hover:bg-zinc-800' : 'text-zinc-700 hover:bg-zinc-100'
          }`}
          data-testid="selection-menu-save-workflow"
          onClick={handleSaveSelectedWorkflow}
        >
          <Save size={14} className="text-blue-500" /> 保存当前选取工作流
        </button>
      </div>
    )}
  </>
);
