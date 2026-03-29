import React, { useLayoutEffect, useMemo, useRef } from 'react';
import type { NodeProps } from '@xyflow/react';
import {
  Handle,
  NodeResizer,
  Position,
  useStore,
  useStoreApi,
  useUpdateNodeInternals,
} from '@xyflow/react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { GraphNode } from '../../../../domains/types/graphTypes';
import { getNodeSpec } from '../../../registry';
import { LazyBase64Image } from '../../../../components/Common/LazyBase64Image';
import { NodeRenderer } from '../../../components/NodeRenderer';
import { useFlowNodeContext } from '../../../../components/Canvas/FlowCanvasContext';

const positionMap = {
  left: Position.Left,
  right: Position.Right,
  top: Position.Top,
  bottom: Position.Bottom,
};

const getHandleOffset = (index: number, count: number) => {
  if (count <= 1) return 50;
  return ((index + 1) / (count + 1)) * 100;
};

const COLLAPSED_NODE_WIDTH = 200;
const COLLAPSED_NODE_HEIGHT = 44;

export const FlowNode = ({ id, selected, dragging }: NodeProps<GraphNode>) => {
  const ctx = useFlowNodeContext();
  const theme = ctx.getTheme();
  const view = ctx.getView();
  const isPerformanceMode = ctx.getIsPerformanceMode();
  const nodeDataBase = ctx.getNodeData();
  const nodeUi = ctx.getNodeUi();
  const nodeHandlers = ctx.getNodeHandlers();
  const selectedNodeId = ctx.getSelectedNodeId();
  const selectedNodeIds = ctx.getSelectedNodeIds();
  const storeSelected = useStore((state) => Boolean(state.nodeLookup.get(id)?.selected));
  const node = ctx.nodeReadModel?.getNodeById?.(id) ?? null;
  const nodeType = node?.type ?? 'text-node';
  const nodeSettings = node?.settings;

  const spec = getNodeSpec(nodeType);
  const handles = spec?.handles ?? [];

  const apiConfigsMap = nodeDataBase?.getApiConfigsMap?.();
  const currentModelId =
    apiConfigsMap?.get(nodeSettings?.model ?? '')?.id ||
    apiConfigsMap?.get(nodeSettings?.model ?? '')?.modelName ||
    nodeSettings?.model ||
    '';
  const currentProvider = apiConfigsMap?.get(nodeSettings?.model ?? '')?.provider || '';
  const isMidjourneyModel =
    currentModelId.includes('mj') || currentProvider.toLowerCase().includes('midjourney');
  const isVeo31 =
    apiConfigsMap?.get(nodeSettings?.model ?? '')?.modelName === 'veo3.1' ||
    currentModelId === 'veo3.1';
  const isVeoFramesEnabled = Boolean(nodeSettings?.veoFramesMode);
  const nodeRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const lastAutoHeightRef = useRef<number | null>(null);
  const updateNodeInternals = useUpdateNodeInternals();
  const store = useStoreApi();
  const shouldAutoExpand = nodeType === 'gen-image' || nodeType === 'gen-video';

  const visibleHandles = useMemo(() => {
    return handles.filter((handle) => {
      if (nodeType === 'gen-image' && (handle.id === 'oref' || handle.id === 'sref')) {
        return false;
      }
      if (nodeType === 'gen-video' && (handle.id === 'veo_start' || handle.id === 'veo_end')) {
        return isVeo31 && isVeoFramesEnabled;
      }
      return true;
    });
  }, [handles, isVeo31, isVeoFramesEnabled, nodeType]);

  const groupedHandles = useMemo(() => {
    const bySide: Record<string, typeof handles> = {};
    visibleHandles.forEach((handle) => {
      const key = `${handle.kind}-${handle.position}`;
      if (!bySide[key]) bySide[key] = [];
      bySide[key].push(handle);
    });
    return bySide;
  }, [visibleHandles]);

  const connectedImages = node ? (ctx.nodeReadModel?.getConnectedInputImages?.(id) ?? []) : [];
  const isCollapsed = Boolean(node?.collapsed);

  const toggleCollapsed = () => {
    if (!node || !ctx.nodeRuntime?.setNodes) return;

    ctx.nodeRuntime.setNodes((prev: GraphNode[]) =>
      prev.map((n) => {
        if (n.id !== node.id) return n;

        if (n.collapsed) {
          return {
            ...n,
            collapsed: false,
            width: n.expandedWidth || spec?.defaultSize.w || n.width || COLLAPSED_NODE_WIDTH,
            height: n.expandedHeight || spec?.defaultSize.h || n.height || COLLAPSED_NODE_HEIGHT,
          };
        }

        return {
          ...n,
          collapsed: true,
          expandedWidth: typeof n.width === 'number' ? n.width : spec?.defaultSize.w,
          expandedHeight: typeof n.height === 'number' ? n.height : spec?.defaultSize.h,
          width: COLLAPSED_NODE_WIDTH,
          height: COLLAPSED_NODE_HEIGHT,
        };
      }),
    );
  };

  useLayoutEffect(() => {
    if (!updateNodeInternals || !node) return;
    updateNodeInternals(node.id);
  }, [
    updateNodeInternals,
    node?.id,
    nodeType,
    isMidjourneyModel,
    isVeo31,
    isVeoFramesEnabled,
    nodeSettings?.model,
  ]);

  useLayoutEffect(() => {
    if (!shouldAutoExpand || !node || isCollapsed) return;
    const container = contentRef.current;
    if (!container || !ctx.nodeRuntime?.setNodes) return;
    const nextHeight = Math.ceil(container.scrollHeight);
    const currentHeight = typeof node.height === 'number' ? node.height : container.clientHeight;
    if (!Number.isFinite(nextHeight) || nextHeight <= currentHeight + 4) return;
    if (lastAutoHeightRef.current === nextHeight) return;
    lastAutoHeightRef.current = nextHeight;
    ctx.nodeRuntime.setNodes((prev: GraphNode[]) =>
      prev.map((n) => (n.id === node.id ? { ...n, height: nextHeight } : n)),
    );
  }, [
    shouldAutoExpand,
    ctx.nodeRuntime,
    node?.id,
    node?.height,
    nodeSettings,
    connectedImages.length,
    isMidjourneyModel,
    isCollapsed,
  ]);
  const currentModel = apiConfigsMap?.get(nodeSettings?.model ?? '');
  const isNanoBanana2 = currentModel
    ? (currentModel.modelName || currentModel.id || '').includes('nano-banana-2')
    : (nodeSettings?.model || '').includes('nano-banana-2');

  if (!node) return null;

  const nodeId = node.id;
  const selectedId =
    selectedNodeId || (selectedNodeIds.size === 1 ? Array.from(selectedNodeIds)[0] : null);
  const selectedNodeExists = selectedId
    ? Boolean(ctx.nodeReadModel?.getNodeById?.(selectedId))
    : false;
  const adjacentSet = selectedNodeExists ? ctx.getAdjacentNodes(selectedId as string) : null;
  const isAdjacent =
    selectedId && selectedId !== nodeId && adjacentSet ? adjacentSet.has(nodeId) : false;

  const isLowDetail = (view?.zoom ?? 1) < 0.4;
  const isSelected =
    selected || storeSelected || Boolean(node.selected) || selectedNodeIds.has(node.id);

  const baseClass = `w-full h-full rounded-xl ${isPerformanceMode ? '' : 'shadow-xl'} transition-shadow duration-150 group flex flex-col node-wrapper relative border ${
    isSelected
      ? 'border-blue-500 ring-1 ring-blue-500' + (isPerformanceMode ? '' : ' shadow-blue-500/20')
      : isAdjacent
        ? 'border-blue-300/60 ring-1 ring-blue-300/60' +
          (isPerformanceMode ? '' : ' shadow-blue-300/30')
        : theme === 'dark'
          ? 'border-zinc-800' + (isPerformanceMode ? '' : ' shadow-black/40')
          : 'border-zinc-200' + (isPerformanceMode ? '' : ' shadow-black/10')
  } ${theme === 'dark' ? 'bg-[#18181b]' : 'bg-white'}`;

  const nodeData = {
    ...nodeDataBase,
    connectedImages,
    isNanoBanana2,
  };

  return (
    <div
      ref={nodeRef}
      data-node-id={node.id}
      data-node-type={node.type}
      data-testid="canvas-node"
      className={baseClass}
      style={{
        zIndex: dragging ? 50 : 10,
        WebkitFontSmoothing: 'antialiased',
        MozOsxFontSmoothing: 'grayscale',
        textRendering: 'optimizeLegibility',
      }}
      onMouseDown={(event) => {
        if (event.button !== 0) return;
        const target = event.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
        ) {
          return;
        }
        const state = store.getState();
        const entry = state.nodeLookup.get(node.id);
        if (!entry) return;
        const isMulti = event.metaKey || event.ctrlKey;
        if (isMulti && entry.selected) {
          state.unselectNodesAndEdges({ nodes: [entry], edges: [] });
        } else {
          state.addSelectedNodes([node.id]);
        }
      }}
      onDoubleClick={(event) => {
        if ((node.type === 'input-image' || node.type === 'video-input') && node.content) {
          event.stopPropagation();
          const isVideo = nodeDataBase?.isVideoUrl?.(node.content);
          nodeDataBase?.setLightboxItem?.({ url: node.content, type: isVideo ? 'video' : 'image' });
        }
      }}
    >
      <NodeResizer
        isVisible={isSelected && !isCollapsed}
        minWidth={240}
        minHeight={120}
        handleStyle={{
          borderRadius: '999px',
          width: 16,
          height: 16,
          background: theme === 'dark' ? '#18181b' : '#ffffff',
          border: `2px solid ${theme === 'dark' ? '#60a5fa' : '#2563eb'}`,
          boxShadow:
            theme === 'dark' ? '0 0 0 1px rgba(24,24,27,0.8)' : '0 0 0 1px rgba(255,255,255,0.9)',
        }}
        lineStyle={{
          borderColor: theme === 'dark' ? 'rgba(96,165,250,0.7)' : 'rgba(37,99,235,0.65)',
          borderWidth: 2,
        }}
      />

      <button
        onClick={(e) => {
          e.stopPropagation();
          toggleCollapsed();
        }}
        className={`absolute left-2 top-2 z-50 inline-flex h-6 min-w-6 items-center justify-center rounded-md border px-1.5 text-[10px] font-medium transition-colors ${
          theme === 'dark'
            ? 'border-zinc-700 bg-zinc-900/90 text-zinc-300 hover:bg-zinc-800'
            : 'border-zinc-300 bg-white/95 text-zinc-600 hover:bg-zinc-100'
        }`}
        onMouseDown={(e) => e.stopPropagation()}
        title={isCollapsed ? '展开节点' : '折叠节点'}
      >
        {isCollapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
      </button>

      <button
        onClick={(e) => {
          e.stopPropagation();
          ctx.nodeRuntime?.deleteNode?.(node.id);
        }}
        className={`absolute -top-2.5 -right-2.5 z-50 p-1 rounded-full shadow border opacity-0 group-hover:opacity-100 transition-opacity scale-90 hover:scale-100 ${
          theme === 'dark'
            ? 'bg-zinc-800 text-zinc-400 hover:text-red-500 hover:bg-zinc-700 border-zinc-700'
            : 'bg-zinc-100 text-zinc-500 hover:text-red-500 hover:bg-zinc-200 border-zinc-300'
        }`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        ×
      </button>

      {visibleHandles.map((handle) => {
        const key = `${handle.kind}-${handle.position}`;
        const siblings = groupedHandles[key] || [];
        const index = siblings.findIndex((h) => h.id === handle.id);
        const offset = getHandleOffset(index, siblings.length);
        const style =
          handle.position === 'left' || handle.position === 'right'
            ? { top: `${offset}%` }
            : { left: `${offset}%` };
        const position = positionMap[handle.position];
        const isTarget = handle.kind === 'target';
        const className = isTarget ? 'input-point' : 'connector connector-right';

        const handleLabels: Record<string, string> = {
          veo_start: '首帧',
          veo_end: '尾帧',
          sref: '风格',
          oref: '角色',
        };
        const labelText = handleLabels[handle.id] || '';

        return (
          <React.Fragment key={`${handle.kind}-${handle.id}`}>
            <Handle
              id={handle.id}
              type={isTarget ? 'target' : 'source'}
              position={position}
              className={className}
              data-testid={isTarget ? 'node-input-handle' : 'node-output-handle'}
              data-handle-id={handle.id}
              style={style}
            />
            {labelText && view.zoom > 0.5 && (
              <div
                className={`absolute px-1 py-0.5 rounded text-[8.5px] font-medium pointer-events-none whitespace-nowrap border shadow-sm ${
                  theme === 'dark'
                    ? 'bg-[#27272a] border-zinc-700 text-zinc-300'
                    : 'bg-white border-zinc-200 text-zinc-600'
                }`}
                style={{
                  top: style.top,
                  left: isTarget ? undefined : '100%',
                  right: isTarget ? '100%' : undefined,
                  transform: 'translateY(-50%)',
                  marginRight: isTarget ? '6px' : undefined,
                  marginLeft: !isTarget ? '6px' : undefined,
                  zIndex: 20,
                }}
              >
                {labelText}
              </div>
            )}
          </React.Fragment>
        );
      })}

      <div
        ref={contentRef}
        className={`overflow-visible rounded-xl flex-1 flex flex-col h-full w-full relative nowheel nopan ${
          theme === 'dark' ? 'bg-[#18181b]' : 'bg-white'
        }`}
      >
        {isCollapsed ? (
          <div
            className={`flex h-full w-full items-center pl-10 pr-8 text-xs font-semibold ${
              theme === 'dark' ? 'text-zinc-200' : 'text-zinc-700'
            }`}
          >
            <span className="truncate">{spec?.label || node.type}</span>
          </div>
        ) : isLowDetail ? (
          <div className="w-full h-full relative">
            {node.type === 'input-image' &&
              node.content &&
              (nodeDataBase?.isVideoUrl?.(node.content) ? (
                <video
                  src={node.content}
                  className="w-full h-full object-cover opacity-80"
                  muted
                  playsInline
                />
              ) : (
                <LazyBase64Image
                  src={node.content}
                  className="w-full h-full object-cover opacity-80"
                  alt=""
                />
              ))}
            {node.type === 'video-input' && node.content && (
              <video
                src={node.content}
                className="w-full h-full object-cover opacity-80"
                muted
                playsInline
              />
            )}
            {!node.content && (
              <div
                className={`p-2 font-bold text-sm truncate ${theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'}`}
              >
                {spec?.label || node.type}
              </div>
            )}
          </div>
        ) : (
          <NodeRenderer
            nodeId={node.id}
            theme={theme}
            view={view}
            isPerformanceMode={isPerformanceMode}
            runtime={ctx.nodeRuntime}
            readModel={ctx.nodeReadModel}
            data={nodeData}
            ui={nodeUi}
            handlers={nodeHandlers}
          />
        )}
      </div>
    </div>
  );
};
