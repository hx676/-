import React, { useRef, useEffect, useCallback, useMemo, useState } from 'react';
import { toPng } from 'html-to-image';
import { getNodesBounds, getViewportForBounds } from '@xyflow/react';
import { icons } from '../../constants/icons';
import { getImageDimensions, getVideoMetadata, isVideoUrl } from '../../utils/media';
import { splitMidjourneyImage } from '../../services/generation/providers/midjourney';
import { usePAICanvasStoreState } from './usePAICanvasStoreState';
import { useChatResize } from '../useChatResize';
import { useCharacterActions } from '../useCharacterActions';
import { useContextMenuActions } from '../../nodes/actions';
import { useKeyboardShortcuts } from '../useKeyboardShortcuts';
import { useGraphReadModel } from '../../domains/graph/readModel';
import { useGenerationFeatureState } from '../../features/generation/useGenerationFeatureState';
import { useImageZoomAction } from '../../features/generation/useImageZoomAction';
import { useMediaFeatureState } from '../../features/media/useMediaFeatureState';
import {
  useStoryboardFeatureState,
  useStoryboardShotsState,
} from '../../features/storyboard/useStoryboardFeatureState';
import { useFlowGraphState } from '../../features/canvas/useFlowGraphState';
import { useCanvasMediaObserver } from '../../features/canvas/useCanvasMediaObserver';
import { useCanvasNodeActions } from '../../features/canvas/useCanvasNodeActions';
import { usePAICanvasAppActions } from './usePAICanvasAppActions';
import { useGraphRuntimeBindings } from './useGraphRuntimeBindings';
import { usePAICanvasAppProps } from './usePAICanvasAppProps';
import { useProjectFeatureState } from '../../features/project/useProjectFeatureState';
import type { NodeSettingsUpdate } from '../../nodes/types';

const blobToDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
        return;
      }
      reject(new Error('图片转 Base64 失败'));
    };
    reader.onerror = () => reject(reader.error || new Error('图片读取失败'));
    reader.readAsDataURL(blob);
  });

const prepareImagesForExport = async (root: HTMLElement) => {
  const images = Array.from(root.querySelectorAll('img'));
  const restorers: Array<() => void> = [];
  const MAX_INLINE_EXPORT_IMAGES = 24;
  const imagesToInline = images.slice(0, MAX_INLINE_EXPORT_IMAGES);

  await Promise.all(
    imagesToInline.map(async (img) => {
      const originalSrc = img.getAttribute('src') || '';
      const originalSrcSet = img.getAttribute('srcset');
      const originalLoading = img.getAttribute('loading');
      const originalDecoding = img.getAttribute('decoding');

      restorers.push(() => {
        if (originalSrc) img.setAttribute('src', originalSrc);
        if (originalSrcSet !== null) img.setAttribute('srcset', originalSrcSet);
        else img.removeAttribute('srcset');
        if (originalLoading !== null) img.setAttribute('loading', originalLoading);
        else img.removeAttribute('loading');
        if (originalDecoding !== null) img.setAttribute('decoding', originalDecoding);
        else img.removeAttribute('decoding');
      });

      img.setAttribute('loading', 'eager');
      img.setAttribute('decoding', 'sync');

      const currentSrc = img.currentSrc || originalSrc;
      if (!currentSrc || currentSrc.startsWith('data:')) return;

      try {
        const response = await fetch(currentSrc);
        if (!response.ok) return;
        const blob = await response.blob();
        const dataUrl = await blobToDataUrl(blob);
        img.setAttribute('src', dataUrl);
        img.removeAttribute('srcset');
      } catch {
        // ignore and keep original src
      }
    }),
  );

  return () => {
    restorers.forEach((restore) => restore());
  };
};

export const usePAICanvasAppState = () => {
  const {
    theme,
    setTheme,
    isPerformanceMode,
    setPerformanceMode,
    jimengUseLocalFile,
    setJimengUseLocalFile,
    projectName,
    setProjectName,
    apiConfigs,
    setApiConfigs,
    normalizeApiConfigs,
    apiTesting,
    setApiTesting,
    apiStatus,
    setApiStatus,
    modelLibrary,
    isEditingProjectName,
    setIsEditingProjectName,
    progressState,
    setProgressState,
    lightboxItem,
    setLightboxItem,
    contextMenu,
    setContextMenu,
    historyContextMenu,
    setHistoryContextMenu,
    activeShot,
    setActiveShot,
    frameContextMenu,
    setFrameContextMenu,
    previewContextMenu,
    setPreviewContextMenu,
    inputImageContextMenu,
    setInputImageContextMenu,
    selectionContextMenu,
    setSelectionContextMenu,
    nodePicker,
    setNodePicker,
    settingsOpen,
    setSettingsOpen,
    charactersOpen,
    setCharactersOpen,
    batchModalOpen,
    setBatchModalOpen,
    activeTool,
    setActiveTool,
    activeDropdown,
    setActiveDropdown,
    isResizingChat,
    setIsResizingChat,
    characterLibrary,
    setCharacterLibrary,
    createCharacterOpen,
    setCreateCharacterOpen,
    createCharacterVideoSourceType,
    setCreateCharacterVideoSourceType,
    createCharacterVideoUrl,
    setCreateCharacterVideoUrl,
    createCharacterSelectedTaskId,
    setCreateCharacterSelectedTaskId,
    createCharacterHistoryDropdownOpen,
    setCreateCharacterHistoryDropdownOpen,
    createCharacterStartSecond,
    setCreateCharacterStartSecond,
    createCharacterEndSecond,
    setCreateCharacterEndSecond,
    createCharacterEndpoint,
    setCreateCharacterEndpoint,
    createCharacterSubmitting,
    setCreateCharacterSubmitting,
    createCharacterVideoError,
    setCreateCharacterVideoError,
    characterReferenceBarExpanded,
    setCharacterReferenceBarExpanded,
    promptLibrary,
    setPromptLibrary,
    promptLibraryForm,
    setPromptLibraryForm,
    promptLibraryCollapsed,
    setPromptLibraryCollapsed,
    promptLibraryEditorOpen,
    setPromptLibraryEditorOpen,
    savedFolderHistoryStore,
    setSavedFolderHistory,
    history,
    setHistory,
    historyOpen,
    setHistoryOpen,
    historyPerformanceMode,
    setHistoryPerformanceMode,
    batchSelectedIds,
    setBatchSelectedIds,
    chatSessions,
    setChatSessions,
    currentChatId,
    setCurrentChatId,
    chatInput,
    setChatInput,
    isChatOpen,
    setIsChatOpen,
    setChatWidth,
    chatFiles,
    setChatFiles,
    chatModel,
    isChatSending,
    setIsChatSending,
    addChatMessage,
  } = usePAICanvasStoreState();

  const canvasRef = useRef<HTMLDivElement | null>(null);

  const {
    nodes,
    setNodes,
    connections,
    setConnections,
    onNodesChange,
    onEdgesChange,
    onConnect,
    viewport: view,
    setViewport: setView,
    handleMove,
    handleSelectionChange,
    handleNodeClick,
    handlePaneClick,
    isDragging,
    isPanning,
    handleNodeDragStart,
    handleNodeDragStop,
    handleMoveStart,
    handleMoveEnd,
    selectedNodeIds,
    selectedNodeId,
    selectedEdgeIds,
    setSelection,
    setSelectedNodeIds,
    setSelectedNodeId,
    setSelectedEdgeIds,
    deleteNode,
    nodesRef,
    connectionsRef,
    selectedNodeIdRef,
    selectedNodeIdsRef,
    selectedEdgeIdsRef,
    viewportRef,
    copiedNodesRef,
    mousePosRef,
  } = useFlowGraphState();

  const [isMouseOverStoryboard, setIsMouseOverStoryboard] = useState(false);

  useEffect(() => {
    normalizeApiConfigs();
  }, [normalizeApiConfigs]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('theme-dark');
      root.classList.remove('theme-light');
    } else {
      root.classList.add('theme-light');
      root.classList.remove('theme-dark');
    }
    document.body.style.backgroundColor = 'var(--color-bg)';
  }, [theme]);

  const updateNodeSettings = useCallback(
    (id: string, newSettings: NodeSettingsUpdate) => {
      setNodes((prev) =>
        prev.map((n) => (n.id === id ? { ...n, settings: { ...n.settings, ...newSettings } } : n)),
      );
    },
    [setNodes],
  );

  const projectNameInputRef = useRef(null);

  // 当视频 URL 改变时清除错误提示
  useEffect(() => {
    setCreateCharacterVideoError(null);
  }, [createCharacterVideoUrl, createCharacterSelectedTaskId, createCharacterVideoSourceType]);

  // 使用 useMemo 创建 nodes Map，优化节点查找性能（O(1) 查找）
  const nodesMap = useMemo(() => {
    const map = new Map();
    nodes.forEach((node) => {
      map.set(node.id, node);
    });
    return map;
  }, [nodes]);

  // 使用 useMemo 创建 apiConfigs Map，优化配置查找性能（O(1) 查找）
  const apiConfigsMap = useMemo(() => {
    const map = new Map();
    apiConfigs.forEach((config) => {
      map.set(config.id, config);
    });
    return map;
  }, [apiConfigs]);

  // 使用 useMemo 创建 history Map，优化历史记录查找性能（O(1) 查找）
  const historyMap = useMemo(() => {
    const map = new Map();
    history.forEach((item) => {
      map.set(item.id, item);
    });
    return map;
  }, [history]);

  const generationConnectionsRef = useRef(connections);
  useEffect(() => {
    generationConnectionsRef.current = connections;
  }, [connections]);

  const {
    getConnectedInputImages,
    getConnectedVideoInputNode,
    getConnectedVideoAnalyzeNode,
    getConnectedTextNodes,
    getOutputConnections,
    getConnectedImageForInput,
    getConnectedSourceNodeByType,
    getPrimaryInputSourceNode,
    getUpstreamNodeByType,
    getAdjacentNodes,
    getNodeById,
    getInputConnections,
  } = useGraphReadModel({
    connections,
    nodes,
    nodesMap,
    history,
  });

  const { updateShot } = useStoryboardShotsState({
    nodesMap,
    updateNodeSettings,
  });

  const {
    startGeneration,
    pollVeoJob,
    pollSoraJob,
    pollMidjourneyJob,
    updatePreviewFromTask,
    previewSync,
    nodeTimers,
  } = useGenerationFeatureState({
    apiConfigsMap,
    modelLibrary,
    setSettingsOpen,
    nodes,
    connections,
    nodesMap,
    setHistory,
    historyMap,
    setNodes,
    connectionsRef: generationConnectionsRef,
    updateShot,
    getConnectedImageForInput,
    splitMidjourneyImage,
    getVideoMetadata,
  });

  const { handleExpandImageZoom } = useImageZoomAction({
    nodesMap,
    apiConfigs,
    setSettingsOpen,
    setHistory,
    pollMidjourneyJob,
  });

  const {
    addEmptyShot,
    deleteShot,
    importShotsFromAnalysis,
    createStoryboardFromAnalysisResult,
    generateSingleShot,
    getDefaultDurationForModel,
    getDefaultDurationsForModel,
  } = useStoryboardFeatureState({
    apiConfigs,
    apiConfigsMap,
    nodesMap,
    updateNodeSettings,
    setNodes,
    setConnections,
    getConnectedVideoAnalyzeNode,
    updateShot,
    startGeneration,
  });

  const {
    filterCharacterPrompt,
    filterScenePrompt,
    handleAutoExtractKeyframes,
    handleSmartExtractKeyframes,
    handleToggleKeyframe,
    handleDrop,
    handleDragOver,
    handleDragLeave,
    handleFileUpload,
    handleVideoFileUpload,
    handleVideoDrop,
    handleGeneratePrompts,
    handleAutoVideoAnalysis,
    getStylePrefix,
    generateFullWorkflow,
  } = useMediaFeatureState({
    apiConfigs,
    setSettingsOpen,
    nodesMap,
    setNodes,
    setConnections,
    setHistory,
    getConnectedVideoInputNode,
    createStoryboardFromAnalysisResult,
  });

  useKeyboardShortcuts({
    deleteNode,
    selectedNodeIdRef,
    selectedNodeIdsRef,
    selectedEdgeIdsRef,
    setSelectedNodeId,
    setSelectedNodeIds,
    setSelectedEdgeIds,
    nodesRef,
    connectionsRef,
    canvasRef,
    view,
    setNodes,
    setConnections,
    handleVideoFileUpload,
    getImageDimensions,
    copiedNodesRef,
    mousePosRef,
  });

  const screenToWorld = useCallback(
    (sx: number, sy: number) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      const localX = rect ? sx - rect.left : sx;
      const localY = rect ? sy - rect.top : sy;
      const current = viewportRef.current;
      return { x: (localX - current.x) / current.zoom, y: (localY - current.y) / current.zoom };
    },
    [canvasRef, viewportRef],
  );

  const handleExportCanvasPng = useCallback(async () => {
    const viewportElement = canvasRef.current?.querySelector(
      '.react-flow__viewport',
    ) as HTMLElement | null;
    if (!viewportElement) {
      alert('当前画布还没有准备好，暂时无法导出 PNG。');
      return;
    }

    const visibleNodes = nodes.filter((node) => !node.hidden);
    if (visibleNodes.length === 0) {
      alert('当前画布没有节点，无法导出 PNG。');
      return;
    }

    const padding = 160;
    const nodesBounds = getNodesBounds(visibleNodes);
    const paddedBounds = {
      x: nodesBounds.x - padding,
      y: nodesBounds.y - padding,
      width: nodesBounds.width + padding * 2,
      height: nodesBounds.height + padding * 2,
    };
    const exportWidth = Math.max(1, Math.ceil(paddedBounds.width));
    const exportHeight = Math.max(1, Math.ceil(paddedBounds.height));
    const totalPixels = exportWidth * exportHeight;
    const pixelRatio = totalPixels <= 4_000_000 ? 2 : totalPixels <= 12_000_000 ? 1.5 : 1;
    const transform = getViewportForBounds(paddedBounds, exportWidth, exportHeight, 0.1, 1, 0.1);

    let restoreImages: (() => void) | null = null;
    try {
      restoreImages = await prepareImagesForExport(viewportElement);
      const dataUrl = await toPng(viewportElement, {
        cacheBust: true,
        backgroundColor: theme === 'dark' ? '#09090b' : '#f8fafc',
        width: exportWidth,
        height: exportHeight,
        pixelRatio,
        style: {
          width: `${exportWidth}px`,
          height: `${exportHeight}px`,
          transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.zoom})`,
          transformOrigin: 'top left',
        },
      });

      const link = document.createElement('a');
      const safeName = String(projectName || 'canvas')
        .trim()
        .replace(/[\\/:*?"<>|]+/g, '-')
        .replace(/\s+/g, '-');
      link.href = dataUrl;
      link.download = `${safeName}-canvas.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setSelectionContextMenu({ visible: false, x: 0, y: 0 });
    } catch (exportError) {
      console.error('导出画布 PNG 失败:', exportError);
      alert('导出画布 PNG 失败，请稍后再试。');
    } finally {
      restoreImages?.();
    }
  }, [canvasRef, nodes, projectName, setSelectionContextMenu, theme]);

  const handlePaneDoubleClick = useCallback(
    (event: React.MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('.react-flow__node')) {
        return;
      }
      if (target && !target.closest('.react-flow__pane') && target.id !== 'canvas-bg') {
        return;
      }
      const world = screenToWorld(event.clientX, event.clientY);
      setNodePicker({
        visible: true,
        x: event.clientX,
        y: event.clientY,
        worldX: world.x,
        worldY: world.y,
        sourceNodeId: undefined,
      });
    },
    [screenToWorld, setNodePicker],
  );

  // 当连接线拖拽松手在空白画布时，弹出节点创建菜单并自动连接
  const connectingNodeRef = useRef<string | null>(null);

  const handleConnectStart = useCallback(
    (
      _event: MouseEvent | TouchEvent,
      params: { nodeId: string | null; handleId: string | null; handleType: string | null },
    ) => {
      connectingNodeRef.current = params.nodeId;
    },
    [],
  );

  const handleConnectEnd = useCallback(
    (event: MouseEvent | TouchEvent) => {
      const sourceNodeId = connectingNodeRef.current;
      connectingNodeRef.current = null;

      if (!sourceNodeId) return;

      const target = event.target as HTMLElement | null;
      // 如果松手在连接点（handle）上，React Flow 会自动处理连接，无需干预
      if (target?.closest('.react-flow__handle')) return;
      // 如果松手在节点上，也跳过
      if (target?.closest('.react-flow__node')) return;

      // 获取鼠标/触摸位置
      let clientX: number, clientY: number;
      if ('touches' in event) {
        const touch = event.changedTouches?.[0];
        if (!touch) return;
        clientX = touch.clientX;
        clientY = touch.clientY;
      } else {
        clientX = event.clientX;
        clientY = event.clientY;
      }

      const world = screenToWorld(clientX, clientY);
      setContextMenu({
        visible: true,
        x: clientX,
        y: clientY,
        worldX: world.x,
        worldY: world.y,
        sourceNodeId: sourceNodeId,
      });
    },
    [screenToWorld, setContextMenu],
  );

  const handlePaneMouseMove = useCallback(
    (event: React.MouseEvent) => {
      const world = screenToWorld(event.clientX, event.clientY);
      mousePosRef.current = world;
    },
    [mousePosRef, screenToWorld],
  );

  const setMousePos = useCallback(
    (pos: { x: number; y: number }) => {
      mousePosRef.current = pos;
    },
    [mousePosRef],
  );

  useCanvasMediaObserver({ canvasRef, nodes });

  const {
    handleSaveProject,
    handleLoadProject,
    handleImportWorkflow,
    handleSaveSelectedWorkflow,
    addFolderToHistory,
    savedFolderHistory,
  } = useProjectFeatureState({
    nodes,
    connections,
    history,
    chatSessions,
    characterLibrary,
    projectName,
    view,
    selectedNodeIds,
    selectedNodeId,
    canvasRef,
    screenToWorld,
    setNodes,
    setConnections,
    setSelectedNodeIds,
    setSelectionContextMenu,
    setHistory,
    setChatSessions,
    setCharacterLibrary,
    setProjectName,
    setView,
    setProgressState,
    historyPerformanceMode,
    savedFolderHistory: savedFolderHistoryStore,
    setSavedFolderHistory,
    updateNodeSettings,
    getConnectedInputImages,
    isVideoUrl,
    splitMidjourneyImage,
  });

  const { disconnectConnection, connectNodes, handleBatchDownload, addNode } = useCanvasNodeActions(
    {
      apiConfigs,
      connections,
      nodesMap,
      nodesRef,
      selectedNodeIdRef,
      selectedNodeIdsRef,
      setNodes,
      setConnections,
      setContextMenu,
      isVideoUrl,
    },
  );

  const {
    handleToggleTheme,
    handleTogglePerformanceMode,
    handleClearCanvas,
    setLightboxOpen,
    deleteHistoryItem,
    addNewModel,
    updateApiConfig,
    deleteApiConfig,
    testApiConnection,
    getStatusColor,
    sendChatMessage,
  } = usePAICanvasAppActions({
    isPerformanceMode,
    setTheme,
    setPerformanceMode,
    setNodes,
    setConnections,
    setLightboxItem,
    setHistory,
    historyContextMenu,
    setHistoryContextMenu,
    apiConfigs,
    apiConfigsMap,
    apiStatus,
    setApiConfigs,
    setApiStatus,
    setApiTesting,
    chatInput,
    chatFiles,
    isChatSending,
    chatModel,
    currentChatId,
    chatSessions,
    setCurrentChatId,
    setSettingsOpen,
    setChatInput,
    setChatFiles,
    setIsChatSending,
    addChatMessage,
  });

  const { handleChatResizeStart } = useChatResize({
    isResizingChat,
    setIsResizingChat,
    setChatWidth,
  });

  const {
    addPromptLibraryItem,
    removePromptLibraryItem,
    applyLibraryPrompt,
    handleSplitGridFromUrl,
    autoArrangeNodes,
    nodeRuntime,
    nodeReadModel,
  } = useGraphRuntimeBindings({
    addNode,
    setNodes,
    setConnections,
    updateNodeSettings,
    deleteNode,
    connectNodes,
    disconnectConnection,
    setSelection,
    startGeneration,
    updatePreviewFromTask,
    updateShot,
    previewSync,
    promptLibraryForm,
    setPromptLibrary,
    setPromptLibraryForm,
    selectedNodeIdRef,
    selectedNodeIdsRef,
    nodesRef,
    connectionsRef,
    screenToWorld,
    getConnectedInputImages,
    getConnectedVideoInputNode,
    getConnectedVideoAnalyzeNode,
    getConnectedTextNodes,
    getOutputConnections,
    getConnectedImageForInput,
    getConnectedSourceNodeByType,
    getPrimaryInputSourceNode,
    getUpstreamNodeByType,
    getNodeById,
    getInputConnections,
  });

  const {
    handleCanvasContextMenu,
    openFrameContextMenu,
    closeFrameContextMenu,
    sendFrameToChat,
    sendFrameToCanvas,
    sendFrameToPreview,
    applyFrameToSelectedNode,
    handleHistoryRightClick,
    applyHistoryToSelectedNode,
    sendHistoryToCanvas,
    sendHistoryToChat,
    sendHistoryToPreview,
    handlePreviewRightClick,
    closePreviewContextMenu,
    sendPreviewToChat,
    sendPreviewToCanvas,
    handleInputImageRightClick,
    closeInputImageContextMenu,
    sendInputImageToChat,
  } = useContextMenuActions({
    screenToWorld,
    nodesMap,
    selectedNodeId,
    selectedNodeIdRef,
    selectedNodeIdsRef,
    historyContextMenu,
    previewContextMenu,
    inputImageContextMenu,
    frameContextMenu,
    setHistoryContextMenu,
    setPreviewContextMenu,
    setInputImageContextMenu,
    setFrameContextMenu,
    setSelectionContextMenu,
    nodeRuntime,
    setChatFiles,
    setIsChatOpen,
    isVideoUrl,
    getImageDimensions,
  });

  const { createCharacter } = useCharacterActions({
    apiConfigs,
    characterLibrary,
    setCharacterLibrary,
    setCreateCharacterOpen,
    setCreateCharacterVideoSourceType,
    setCreateCharacterVideoUrl,
    setCreateCharacterSelectedTaskId,
    setCreateCharacterStartSecond,
    setCreateCharacterEndSecond,
    setCreateCharacterEndpoint,
    setCreateCharacterSubmitting,
  });

  const nodeContext = useMemo(() => {
    const getNodeData = () => ({
      isVideoUrl,
      getApiConfigs: () => apiConfigs,
      getApiConfigsMap: () => apiConfigsMap,
      generateFullWorkflow,
      setSettingsOpen,
      filterScenePrompt,
      filterCharacterPrompt,
      getStylePrefix,
      getHistory: () => history,
      getCharacterLibrary: () => characterLibrary,
      setCharacterLibrary,
      createCharacterEndpoint,
      setHistory,
      setLightboxItem,
      setLightboxOpen,
      screenToWorld,
      getDefaultDurationForModel,
      getDefaultDurationsForModel,
      savedFolderHistory,
      addFolderToHistory,
      nodeTimers,
      getStatusColor,
      connectingTarget: null as string | null,
      connectingInputType: null as string | null,
      getPromptLibrary: () => promptLibrary,
      promptLibraryCollapsed,
      promptLibraryEditorOpen,
      getPromptLibraryForm: () => promptLibraryForm,
      setPromptLibraryCollapsed,
      setPromptLibraryEditorOpen,
      setPromptLibraryForm,
    });

    const getNodeUi = () => ({
      activeShot,
      setActiveShot,
      setIsMouseOverStoryboard,
      characterReferenceBarExpanded,
      setCharacterReferenceBarExpanded,
      setCharactersOpen,
      setChatFiles,
      setIsChatOpen,
      setActiveDropdown,
      activeDropdown,
      setMousePos,
      setConnectingTarget: () => {},
      setConnectingInputType: () => {},
    });

    const getNodeHandlers = () => ({
      handleDrop,
      handleDragOver,
      handleDragLeave,
      handleInputImageRightClick,
      handleFileUpload,
      handleVideoDrop,
      handleVideoFileUpload,
      handleAutoExtractKeyframes,
      handleSmartExtractKeyframes,
      handleToggleKeyframe,
      openFrameContextMenu,
      handleAutoVideoAnalysis,
      handleGeneratePrompts,
      importShotsFromAnalysis,
      generateSingleShot,
      deleteShot,
      addEmptyShot,
      handlePreviewRightClick,
      getImageDimensions,
      addPromptLibraryItem,
      applyLibraryPrompt,
      removePromptLibraryItem,
      handleNodeMouseUp: () => {},
    });

    return {
      getTheme: () => theme,
      getView: () => view,
      getIsPerformanceMode: () => isPerformanceMode,
      nodeRuntime,
      nodeReadModel,
      getNodeData,
      getNodeUi,
      getNodeHandlers,
      getSelectedNodeId: () => selectedNodeId,
      getSelectedNodeIds: () => selectedNodeIds,
      getAdjacentNodes,
    };
  }, [
    activeDropdown,
    activeShot,
    addEmptyShot,
    addPromptLibraryItem,
    addFolderToHistory,
    apiConfigs,
    apiConfigsMap,
    applyLibraryPrompt,
    characterLibrary,
    characterReferenceBarExpanded,
    createCharacterEndpoint,
    deleteShot,
    filterCharacterPrompt,
    filterScenePrompt,
    generateFullWorkflow,
    generateSingleShot,
    getAdjacentNodes,
    getDefaultDurationForModel,
    getDefaultDurationsForModel,
    getImageDimensions,
    getStatusColor,
    getStylePrefix,
    handleAutoExtractKeyframes,
    handleAutoVideoAnalysis,
    handleDragLeave,
    handleDragOver,
    handleDrop,
    handleFileUpload,
    handleGeneratePrompts,
    handleInputImageRightClick,
    handlePreviewRightClick,
    handleSmartExtractKeyframes,
    handleToggleKeyframe,
    handleVideoDrop,
    handleVideoFileUpload,
    history,
    importShotsFromAnalysis,
    isPerformanceMode,
    isVideoUrl,
    nodeReadModel,
    nodeRuntime,
    nodeTimers,
    openFrameContextMenu,
    promptLibrary,
    promptLibraryCollapsed,
    promptLibraryEditorOpen,
    promptLibraryForm,
    removePromptLibraryItem,
    savedFolderHistory,
    screenToWorld,
    selectedNodeId,
    selectedNodeIds,
    setActiveDropdown,
    setActiveShot,
    setCharacterLibrary,
    setCharacterReferenceBarExpanded,
    setCharactersOpen,
    setChatFiles,
    setIsChatOpen,
    setIsMouseOverStoryboard,
    setLightboxItem,
    setLightboxOpen,
    setPromptLibraryCollapsed,
    setPromptLibraryEditorOpen,
    setPromptLibraryForm,
    setHistory,
    setMousePos,
    setSettingsOpen,
    theme,
    view,
  ]);

  const {
    artProgressProps,
    appShellProps,
    layoutClassName,
    topBarProps,
    panelsAreaProps,
    canvasAreaProps,
    contextMenusProps,
    modalsAreaProps,
  } = usePAICanvasAppProps({
    theme,
    progressState,
    isEditingProjectName,
    projectName,
    setProjectName,
    setIsEditingProjectName,
    projectNameInputRef,
    isPerformanceMode,
    handleTogglePerformanceMode,
    handleBatchDownload,
    handleToggleTheme,
    handleClearCanvas,
    setSettingsOpen,
    activeTool,
    setActiveTool,
    historyOpen,
    setHistoryOpen,
    charactersOpen,
    setCharactersOpen,
    isChatOpen,
    setIsChatOpen,
    autoArrangeNodes,
    handleSaveProject,
    handleLoadProject,
    handleImportWorkflow,
    historyPerformanceMode,
    setHistoryPerformanceMode,
    setHistory,
    history,
    lightboxItem,
    setLightboxItem,
    deleteHistoryItem,
    handleHistoryRightClick,
    pollVeoJob,
    pollSoraJob,
    setBatchModalOpen,
    setBatchSelectedIds,
    apiConfigs,
    setCreateCharacterEndpoint,
    setCreateCharacterOpen,
    characterLibrary,
    setCharacterLibrary,
    icons,
    handleChatResizeStart,
    getStatusColor,
    sendChatMessage,
    canvasRef,
    view,
    nodes,
    connections,
    onNodesChange,
    onEdgesChange,
    onConnect,
    onMove: handleMove,
    onMoveStart: handleMoveStart,
    onMoveEnd: handleMoveEnd,
    onNodeDragStart: handleNodeDragStart,
    onNodeDragStop: handleNodeDragStop,
    onSelectionChange: handleSelectionChange,
    onNodeClick: handleNodeClick,
    onPaneClick: handlePaneClick,
    onPaneDoubleClick: handlePaneDoubleClick,
    onConnectEnd: handleConnectEnd,
    onConnectStart: handleConnectStart,
    onPaneMouseMove: handlePaneMouseMove,
    nodeContext,
    handleCanvasContextMenu,
    contextMenu,
    setContextMenu,
    nodeRuntime,
    historyContextMenu,
    setHistoryContextMenu,
    setFrameContextMenu,
    sendHistoryToChat,
    sendHistoryToCanvas,
    sendHistoryToPreview,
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
    settingsOpen,
    jimengUseLocalFile,
    setJimengUseLocalFile,
    addNewModel,
    updateApiConfig,
    deleteApiConfig,
    testApiConnection,
    apiTesting,
    apiStatus,
    setApiConfigs,
    createCharacterOpen,
    createCharacterVideoSourceType,
    setCreateCharacterVideoSourceType,
    setCreateCharacterSelectedTaskId,
    setCreateCharacterVideoUrl,
    setCreateCharacterVideoError,
    createCharacterVideoUrl,
    createCharacterSelectedTaskId,
    createCharacterHistoryDropdownOpen,
    setCreateCharacterHistoryDropdownOpen,
    historyMap,
    createCharacterVideoError,
    createCharacterStartSecond,
    setCreateCharacterStartSecond,
    createCharacterEndSecond,
    setCreateCharacterEndSecond,
    createCharacterEndpoint,
    createCharacter,
    createCharacterSubmitting,
    setCreateCharacterSubmitting,
    batchModalOpen,
    batchSelectedIds,
    nodePicker,
    setNodePicker,
    screenToWorld,
    isVideoUrl,
    getImageDimensions,
    addNode,
    isDragging,
    isPanning,
  });

  return {
    artProgressProps,
    appShellProps,
    layoutClassName,
    topBarProps,
    panelsAreaProps,
    canvasAreaProps,
    contextMenusProps,
    modalsAreaProps,
  };
};

export type PAICanvasAppState = ReturnType<typeof usePAICanvasAppState>;
