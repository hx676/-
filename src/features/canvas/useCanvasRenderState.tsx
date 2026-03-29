import { useCallback, useMemo } from 'react';
import { ConnectionLayer } from '../../components/Canvas/ConnectionLayer';
import { NodeRenderer } from '../../components/Nodes/NodeRenderer';
import { LazyBase64Image } from '../../components/Common/LazyBase64Image';
import { Camera, Edit, Forward, Plus, User, Video, X } from '../../constants/icons';

type CanvasRenderStateParams = Record<string, any>;

export const useCanvasRenderState = (params: CanvasRenderStateParams) => {
    const {
        connections,
        nodesMap,
        connectionsByNode,
        connectingSource,
        connectingTarget,
        connectingInputType,
        mousePos,
        apiConfigsMap,
        selectedNodeId,
        disconnectConnection,
        visibleNodes,
        selectedNodeIds,
        getAdjacentNodes,
        getConnectedInputImages,
        theme,
        view,
        dragNodeId,
        hoverTargetId,
        deleteNode,
        handleNodeMouseUp,
        handleNodeDragStart,
        screenToWorld,
        setDragNodeId,
        setSelection,
        setSelectedNodeId,
        setSelectedNodeIds,
        setActiveDropdown,
        setHoverTargetId,
        setConnectingSource,
        setConnectingTarget,
        setConnectingInputType,
        setResizingNodeId,
        setLightboxItem,
        isVideoUrl,
        getDefaultDurationForModel,
        getDefaultDurationsForModel,
        nodeRuntime,
        nodeReadModel,
        apiConfigs,
        globalApiKey,
        generateFullWorkflow,
        setSettingsOpen,
        filterScenePrompt,
        filterCharacterPrompt,
        getStylePrefix,
        history,
        characterLibrary,
        setCharacterLibrary,
        createCharacterEndpoint,
        setHistory,
        setLightboxOpen,
        savedFolderHistory,
        addFolderToHistory,
        nodeTimers,
        getStatusColor,
        promptLibrary,
        promptLibraryCollapsed,
        promptLibraryEditorOpen,
        promptLibraryForm,
        setPromptLibraryCollapsed,
        setPromptLibraryEditorOpen,
        setPromptLibraryForm,
        activeShot,
        setActiveShot,
        setIsMouseOverStoryboard,
        characterReferenceBarExpanded,
        setCharacterReferenceBarExpanded,
        setCharactersOpen,
        setChatFiles,
        setIsChatOpen,
        activeDropdown,
        setMousePos,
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
        isPerformanceMode,
    } = params;
    const renderConnections = useCallback(() => {
        return (
            <ConnectionLayer
                connections={connections}
                nodesMap={nodesMap}
                connectionsByNode={connectionsByNode}
                connectingSource={connectingSource}
                connectingTarget={connectingTarget}
                connectingInputType={connectingInputType}
                mousePos={mousePos}
                apiConfigsMap={apiConfigsMap}
                selectedNodeId={selectedNodeId}
                onDisconnectConnection={disconnectConnection}
                visibleNodes={visibleNodes}
            />
        );
    }, [connections, nodesMap, connectionsByNode, connectingSource, connectingTarget, connectingInputType, mousePos, apiConfigsMap, selectedNodeId, disconnectConnection, visibleNodes]);

    // 使用 useMemo 缓存节点的连接状态，避免每次渲染时重复计算
    const nodeConnectedStatus = useMemo(() => {
        const status = new Map(); // nodeId -> boolean
        connections.forEach((conn: any) => {
            if (!conn.inputType || conn.inputType === 'default') {
                status.set(conn.to, true);
            }
        });
        return status;
    }, [connections]);

    // 缓存相邻节点集合，避免在renderNode中重复计算
    const adjacentNodesCache = useMemo(() => {
        const cache = new Map();
        if (selectedNodeId || selectedNodeIds.size > 0) {
            const selectedId = selectedNodeId || (selectedNodeIds.size === 1 ? Array.from(selectedNodeIds)[0] : null);
            if (selectedId) {
                cache.set(selectedId, getAdjacentNodes(selectedId));
            }
        }
        return cache;
    }, [selectedNodeId, selectedNodeIds, getAdjacentNodes]);

    // NodeItem 组件：提取节点渲染逻辑，使用 React.memo 优化
    // 注意：由于 renderNode 的 JSX 内容非常长（约 2700 行），完整提取需要大量工作
    // 我们采用更实用的方法：保持 renderNode 函数的结构，但通过 React.memo 优化
    // 关键优化点：
    // 1. 所有回调函数都使用 useCallback 优化（已完成）
    // 2. ConnectionLayer 已提取并优化（已完成）
    // 3. CSS 渲染优化（已完成）
    // 4. 通过计算 props 减少不必要的重渲染

    const renderNode = useCallback((node: any) => {
        // LOD (Level of Detail) 阈值
        const LOD_THRESHOLD = 0.4;
        const isLowDetail = view.zoom < LOD_THRESHOLD;

        const isSelected = selectedNodeId === node.id || selectedNodeIds.has(node.id);
        const connectedImages = getConnectedInputImages(node.id);
        const isHoverTarget = hoverTargetId === node.id;
        // 使用缓存的连接状态，O(1) 查找
        const isConnected = nodeConnectedStatus.get(node.id) || false;
        // 判断节点是否正在被拖动（包括多选拖动），用于提升 z-index 避免被遮挡
        const isDragging = dragNodeId === node.id || (dragNodeId && selectedNodeIds.has(node.id));

        // 功能3：检查是否为相邻节点（当有节点被选中时）- 使用缓存的相邻节点集合
        const selectedId = selectedNodeId || (selectedNodeIds.size === 1 ? Array.from(selectedNodeIds)[0] : null);
        const adjacentSet = selectedId ? adjacentNodesCache.get(selectedId) : null;
        const isAdjacent = selectedId && selectedId !== node.id && adjacentSet && adjacentSet.has(node.id);

        // 判断是否为Nano Banana 2模型 - 使用 Map 优化查找（O(1)）
        const currentModel = apiConfigsMap.get(node.settings?.model);
        const isNanoBanana2 = currentModel
            ? ((currentModel.modelName || currentModel.id || '').includes('nano-banana-2'))
            : ((node.settings?.model || '').includes('nano-banana-2'));

        const nodeData = {
            isVideoUrl,
            connectedImages,
            getApiConfigs: () => apiConfigs,
            getApiConfigsMap: () => apiConfigsMap,
            globalApiKey,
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
            connectingTarget,
            connectingInputType,
            isNanoBanana2,
            getPromptLibrary: () => promptLibrary,
            promptLibraryCollapsed,
            promptLibraryEditorOpen,
            getPromptLibraryForm: () => promptLibraryForm,
            setPromptLibraryCollapsed,
            setPromptLibraryEditorOpen,
            setPromptLibraryForm,
        };

        const nodeUi = {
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
            setConnectingTarget,
            setConnectingInputType,
        };

        const nodeHandlers = {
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
            handleNodeMouseUp,
        };

        // 低细节模式：只渲染核心内容
        if (isLowDetail) {
            return (
                <div
                    key={node.id}
                    data-node-id={node.id}
                    className={`absolute node-wrapper flex flex-col ${isSelected
                        ? 'ring-1 ring-blue-500'
                        : theme === 'dark'
                            ? 'border border-zinc-800'
                            : 'border border-zinc-200'
                        } ${theme === 'dark' ? 'bg-[#18181b]' : 'bg-white'}`}
                    style={{
                        left: node.x,
                        top: node.y,
                        width: node.width,
                        height: node.height,
                        cursor: (dragNodeId === node.id || (dragNodeId && selectedNodeIds.has(node.id))) ? 'grabbing' : 'default',
                        zIndex: isDragging ? 50 : 10, // 拖动时提升 z-index，避免被其他节点遮挡
                        border: `1px solid ${theme === 'dark' ? '#3f3f46' : '#e4e4e7'}`,
                        background: theme === 'dark' ? '#18181b' : '#fff',
                        boxShadow: 'none',
                        borderRadius: '0',
                        transform: 'translateZ(0)',
                        backfaceVisibility: 'hidden'
                    }}
                    onMouseDown={(e) => {
                        if (e.button === 0) {
                            e.stopPropagation();
                        if (e.ctrlKey || e.metaKey) {
                            const newSet = new Set(selectedNodeIds);
                            if (newSet.has(node.id)) {
                                newSet.delete(node.id);
                            } else {
                                newSet.add(node.id);
                            }
                            const nextActiveId = newSet.size === 1 ? Array.from(newSet)[0] : null;
                            setSelection(newSet, nextActiveId);
                        } else {
                            const isAlreadySelected = selectedNodeIds.has(node.id);
                            if (isAlreadySelected && selectedNodeIds.size > 1) {
                                setSelectedNodeId(node.id);
                            } else {
                                setSelection(new Set([node.id]), node.id);
                            }
                        }
                            setDragNodeId(node.id);
                            handleNodeDragStart(node.id, e);
                        }
                    }}
                    onMouseEnter={() => { if (connectingSource || connectingTarget) setHoverTargetId(node.id); }}
                    onMouseLeave={() => { if ((connectingSource || connectingTarget) && hoverTargetId === node.id) setHoverTargetId(null); }}
                    onMouseUp={(e) => handleNodeMouseUp(node.id, e)}
                >
                    {/* 仅显示核心图片/视频 */}
                    {node.type === 'input-image' && node.content && (
                        <div className="w-full h-full relative">
                            {isVideoUrl(node.content) ? (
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
                            )}
                        </div>
                    )}
                    {node.type === 'video-input' && node.content && (
                        <video
                            src={node.content}
                            className="w-full h-full object-cover opacity-80"
                            muted
                            playsInline
                        />
                    )}
                    {!node.content && (
                        <div className={`p-2 font-bold text-sm truncate ${theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'}`}>
                            {node.type === 'input-image' ? '图片' :
                                node.type === 'video-input' ? '视频' :
                                        node.type === 'grsai-image' ? 'GRSAI \u51fa\u56fe' :
                                        node.type === 'gen-image' ? '生成图片' :
                                            node.type === 'gen-video' ? '生成视频' :
                                                node.type === 'text-node' ? '文字' :
                                                    node.type === 'grsai-chat' ? 'GRSAI 接口' :
                                                    node.type === 'codeproxy-chat' ? 'CodeProxy 接口' :
                                                    node.type === 'script-beat' ? '剧本节拍' :
                                                    node.type === 'intelligent-episode' ? '智能分集' :
                                                    node.type === 'episode-splitter' ? '分集拆解' :
                                                    node.type === 'asset-splitter' ? '元素拆解' :
                                                    node.type === 'nine-grid-splitter' ? '九宫格拆解' :
                                                    node.type === 'preview' ? '预览' :
                                                    node.type === 'novel-input' ? '小说输入' :
                                                        node.type === 'extract-characters-scenes' ? '提取角色和场景' :
                                                            node.type === 'character-description' ? '角色描述' :
                                                                node.type === 'scene-description' ? '场景描述' :
                                                                    node.type === 'create-character' ? '创建角色' :
                                                                        node.type === 'create-scene' ? '创建场景' :
                                                                            node.type === 'generate-character-video' ? '生成角色视频' :
                                                                                node.type === 'generate-scene-video' ? '生成场景视频' :
                                                                                    node.type === 'generate-character-image' ? '生成角色图片' :
                                                                                        node.type === 'generate-scene-image' ? '生成场景图片' :
                                                                                            node.type === 'local-save' ? '保存到本地' :
                                                                                                node.type || '节点'}
                        </div>
                    )}

                    {/* 保留连接点占位符，确保连线位置正确（简化样式） */}
                    {node.type !== 'input-image' && node.type !== 'video-input' && node.type !== 'video-analyze' && (
                        node.type === 'image-compare' ? (
                            <>
                                <div
                                    className="input-point"
                                    style={{
                                        top: '33%',
                                        left: '-0.25rem',
                                        width: '0.5rem',
                                        height: '0.5rem',
                                        backgroundColor: isConnected ? '#60a5fa' : '#52525b',
                                        borderRadius: '50%',
                                        position: 'absolute',
                                        zIndex: 20,
                                        pointerEvents: 'auto'
                                    }}
                                    onMouseDown={(e) => {
                                        e.stopPropagation();
                                        e.preventDefault();
                                        const world = screenToWorld(e.clientX, e.clientY);
                                        setMousePos(world);
                                        setConnectingTarget(node.id);
                                        setConnectingInputType('default');
                                    }}
                                    onMouseUp={(e) => handleNodeMouseUp(node.id, e, 'default')}
                                />
                                <div
                                    className="input-point"
                                    style={{
                                        top: '66%',
                                        left: '-0.25rem',
                                        width: '0.5rem',
                                        height: '0.5rem',
                                        backgroundColor: isConnected ? '#60a5fa' : '#52525b',
                                        borderRadius: '50%',
                                        position: 'absolute',
                                        zIndex: 20,
                                        pointerEvents: 'auto'
                                    }}
                                    onMouseDown={(e) => {
                                        e.stopPropagation();
                                        e.preventDefault();
                                        const world = screenToWorld(e.clientX, e.clientY);
                                        setMousePos(world);
                                        setConnectingTarget(node.id);
                                        setConnectingInputType('default');
                                    }}
                                    onMouseUp={(e) => handleNodeMouseUp(node.id, e, 'default')}
                                />
                            </>
                        ) : (
                            <div
                                className="input-point"
                                style={{
                                    top: '50%',
                                    left: '-0.25rem',
                                    width: '0.5rem',
                                    height: '0.5rem',
                                    backgroundColor: isConnected ? '#60a5fa' : '#52525b',
                                    borderRadius: '50%',
                                    position: 'absolute',
                                    zIndex: 20,
                                    pointerEvents: 'auto'
                                }}
                                onMouseDown={(e) => {
                                    e.stopPropagation();
                                    e.preventDefault();
                                    const world = screenToWorld(e.clientX, e.clientY);
                                    setMousePos(world);
                                    setConnectingTarget(node.id);
                                    setConnectingInputType('default');
                                }}
                                onMouseUp={(e) => handleNodeMouseUp(node.id, e, 'default')}
                            />
                        )
                    )}
                    {node.type !== 'local-save' && (
                        <div
                            className="connector connector-right"
                            style={{
                                position: 'absolute',
                                top: '50%',
                                right: '-0.45rem',
                                width: '0.9rem',
                                height: '0.9rem',
                                backgroundColor: connectingSource === node.id ? '#d4d4d8' : '#27272a',
                                border: '1px solid #71717a',
                                borderRadius: '50%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'crosshair',
                                zIndex: 30,
                                opacity: connectingSource === node.id ? 1 : 0.5,
                                pointerEvents: 'auto'
                            }}
                            onMouseDown={(e) => {
                                e.stopPropagation();
                                e.preventDefault();
                                const world = screenToWorld(e.clientX, e.clientY);
                                setMousePos(world);
                                setConnectingSource(node.id);
                            }}
                        >
                            <Plus size={10} />
                        </div>
                    )}
                </div>
            );
        }

        // 高细节模式：完整渲染逻辑
        return (
            <div
                key={node.id}
                data-node-id={node.id}
                className={`absolute rounded-xl ${isPerformanceMode ? '' : 'shadow-xl'} transition-shadow duration-150 group flex flex-col node-wrapper ${isSelected
                    ? 'ring-1 ring-blue-500' + (isPerformanceMode ? '' : ' shadow-blue-500/20')
                    : isAdjacent
                        ? 'ring-2 ring-blue-300/60' + (isPerformanceMode ? '' : ' shadow-blue-300/30')
                        : theme === 'dark'
                            ? 'border border-zinc-800' + (isPerformanceMode ? '' : ' shadow-black/40')
                            : 'border border-zinc-200' + (isPerformanceMode ? '' : ' shadow-black/10')
                    } ${isHoverTarget && ((connectingSource && connectingSource !== node.id) || (connectingTarget && connectingTarget !== node.id)) ? 'ring-2 ring-green-500/50' : ''} ${theme === 'dark' ? 'bg-[#18181b]' : 'bg-white'
                    }`}
                style={{
                    left: node.x,
                    top: node.y,
                    width: node.width,
                    height: node.height,
                    cursor: (dragNodeId === node.id || (dragNodeId && selectedNodeIds.has(node.id))) ? 'grabbing' : 'default',
                    zIndex: isDragging ? 50 : 10, // 拖动时提升 z-index，避免被其他节点遮挡
                    boxShadow: isPerformanceMode ? undefined : (isDragging ? (theme === 'dark' ? '0 0 25px rgba(59, 130, 246, 0.6), 0 0 10px rgba(59, 130, 246, 0.4)' : '0 0 25px rgba(59, 130, 246, 0.4), 0 0 10px rgba(59, 130, 246, 0.2)') : undefined),
                    WebkitFontSmoothing: 'antialiased',
                    MozOsxFontSmoothing: 'grayscale',
                    textRendering: 'optimizeLegibility',
                    transform: 'translateZ(0)',
                    backfaceVisibility: 'hidden'
                }}
                onMouseDown={(e) => {
                    if (e.button === 0) {
                        e.stopPropagation();
                        // 如果按住了Ctrl键，添加到多选
                        if (e.ctrlKey || e.metaKey) {
                            const newSet = new Set(selectedNodeIds);
                            if (newSet.has(node.id)) {
                                newSet.delete(node.id);
                            } else {
                                newSet.add(node.id);
                            }
                            const nextActiveId = newSet.size === 1 ? Array.from(newSet)[0] : null;
                            setSelection(newSet, nextActiveId);
                        } else {
                            // 如果没有按住Ctrl，检查该节点是否已经在多选集合中
                            const isAlreadySelected = selectedNodeIds.has(node.id);
                            if (isAlreadySelected && selectedNodeIds.size > 1) {
                                // 如果节点已经在多选集合中，保持多选状态，不重置
                                // 只更新 selectedNodeId 为当前节点（用于显示详情等）
                                setSelectedNodeId(node.id);
                            } else {
                                // 单选模式：重置为只选中当前节点
                                setSelection(new Set([node.id]), node.id);
                            }
                        }
                        setDragNodeId(node.id);
                        handleNodeDragStart(node.id, e);
                        setActiveDropdown(null);
                    }
                }}
                onMouseEnter={() => { if (connectingSource || connectingTarget) setHoverTargetId(node.id); }}
                onMouseLeave={() => { if ((connectingSource || connectingTarget) && hoverTargetId === node.id) setHoverTargetId(null); }}
                onMouseUp={(e) => handleNodeMouseUp(node.id, e)}
                onDoubleClick={(e) => {
                    // 功能6：双击图片或视频节点显示预览弹窗
                    if ((node.type === 'input-image' || node.type === 'video-input') && node.content) {
                        e.stopPropagation();
                        setLightboxItem({ url: node.content, type: isVideoUrl(node.content) ? 'video' : 'image' });
                    }
                }}
            >
                <button
                    onClick={(e) => { e.stopPropagation(); deleteNode(node.id); }}
                    className={`absolute -top-2.5 -right-2.5 z-50 p-1 rounded-full shadow border opacity-0 group-hover:opacity-100 transition-opacity scale-90 hover:scale-100 ${theme === 'dark'
                        ? 'bg-zinc-800 text-zinc-400 hover:text-red-500 hover:bg-zinc-700 border-zinc-700'
                        : 'bg-zinc-100 text-zinc-500 hover:text-red-500 hover:bg-zinc-200 border-zinc-300'
                        }`}
                    onMouseDown={(e) => e.stopPropagation()}
                >
                    <X size={12} />
                </button>
                <div
                    className="absolute bottom-0 right-0 w-8 h-8 z-[100] resize-handle flex items-end justify-end pr-1.5 pb-1.5"
                    title="拖动调整节点大小"
                    onMouseDown={(e) => { e.stopPropagation(); e.preventDefault(); setResizingNodeId(node.id); }}
                >
                    <div className={`flex h-5 w-5 items-center justify-center rounded-md border shadow-sm ${theme === 'dark'
                        ? 'border-zinc-600 bg-zinc-800/95 text-zinc-300'
                        : 'border-zinc-300 bg-white/95 text-zinc-600'
                        }`}>
                        <svg width="10" height="10" viewBox="0 0 8 8" fill="none">
                            <path d="M8 0L8 8L0 8" stroke="currentColor" strokeWidth="1.8" />
                        </svg>
                    </div>
                </div>

                {node.type !== 'input-image' && node.type !== 'video-input' && node.type !== 'video-analyze' && (
                    node.type === 'image-compare' ? (
                        <>
                            <div
                                className={`input-point ${connectingTarget === node.id && !connectingInputType ? 'active' : ''}`}
                                style={{ top: '33%' }}
                                title="图 1 输入"
                                onMouseDown={(e) => {
                                    e.stopPropagation();
                                    e.preventDefault();
                                    // 立即计算并更新当前鼠标的世界坐标，防止线条乱飞
                                    const world = screenToWorld(e.clientX, e.clientY);
                                    setMousePos(world);
                                    setConnectingTarget(node.id);
                                    setConnectingInputType('default');
                                }}
                                onMouseUp={(e) => handleNodeMouseUp(node.id, e, 'default')}
                            />
                            <div
                                className={`input-point ${connectingTarget === node.id && !connectingInputType ? 'active' : ''}`}
                                style={{ top: '66%' }}
                                title="图 2 输入"
                                onMouseDown={(e) => {
                                    e.stopPropagation();
                                    e.preventDefault();
                                    // 立即计算并更新当前鼠标的世界坐标，防止线条乱飞
                                    const world = screenToWorld(e.clientX, e.clientY);
                                    setMousePos(world);
                                    setConnectingTarget(node.id);
                                    setConnectingInputType('default');
                                }}
                                onMouseUp={(e) => handleNodeMouseUp(node.id, e, 'default')}
                            />
                        </>
                    ) : (
                        <div
                            className={`input-point ${isConnected ? 'connected' : ''} ${connectingTarget === node.id && !connectingInputType ? 'active' : ''}`}
                            title="输入"
                            onMouseDown={(e) => {
                                e.stopPropagation();
                                e.preventDefault();
                                // 立即计算并更新当前鼠标的世界坐标，防止线条乱飞
                                const world = screenToWorld(e.clientX, e.clientY);
                                setMousePos(world);
                                setConnectingTarget(node.id);
                                setConnectingInputType('default');
                            }}
                            onMouseUp={(e) => handleNodeMouseUp(node.id, e, 'default')}
                        />
                    )
                )}

                {node.type !== 'local-save' && (
                    <div
                        className={`connector connector-right ${connectingSource === node.id ? 'active' : ''} ${connectingTarget && hoverTargetId === node.id ? 'ring-2 ring-green-500/50' : ''}`}
                        title="输出"
                        onMouseDown={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            // 立即计算并更新当前鼠标的世界坐标，防止线条乱飞
                            const world = screenToWorld(e.clientX, e.clientY);
                            setMousePos(world);
                            setConnectingSource(node.id);
                        }}
                        onMouseEnter={() => { if (connectingTarget) setHoverTargetId(node.id); }}
                        onMouseLeave={() => { if (connectingTarget && hoverTargetId === node.id) setHoverTargetId(null); }}
                    >
                        <Plus size={10} />
                    </div>
                )}


                <div
                    className={`overflow-hidden rounded-xl flex-1 flex flex-col pointer-events-none h-full w-full relative ${theme === 'dark' ? 'bg-[#18181b]' : 'bg-white'
                        }`}
                >
                    <NodeRenderer
                        nodeId={node.id}
                        theme={theme}
                        view={view}
                        isPerformanceMode={isPerformanceMode}
                        runtime={nodeRuntime}
                        readModel={nodeReadModel}
                        data={nodeData}
                        ui={nodeUi}
                        handlers={nodeHandlers}
                    />
                </div>
            </div>
        );
    }, [selectedNodeId, selectedNodeIds, hoverTargetId, nodeConnectedStatus, adjacentNodesCache, apiConfigsMap, getConnectedInputImages, theme, view, dragNodeId, connectingSource, connectingTarget, connectingInputType, deleteNode, handleNodeMouseUp, handleNodeDragStart, screenToWorld, setDragNodeId, setSelection, setSelectedNodeId, setSelectedNodeIds, setActiveDropdown, setHoverTargetId, setConnectingSource, setConnectingTarget, setConnectingInputType, setResizingNodeId, setLightboxItem, isVideoUrl, getDefaultDurationForModel, getDefaultDurationsForModel, nodeRuntime, nodeReadModel]);


    return { renderConnections, renderNode };
};
