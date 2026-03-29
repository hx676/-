import React from 'react';
import { AssetSplitterNode } from './AssetSplitterNode';
import { AssetBatchGenerateNode } from './AssetBatchGenerateNode';
import { CodeProxyChatNode } from './CodeProxyChatNode';
import { CreateEntityNode } from './CreateEntityNode';
import { DescriptionNode } from './DescriptionNode';
import { ElementExtractNode } from './ElementExtractNode';
import { EpisodeSplitterNode } from './EpisodeSplitterNode';
import { ExtractCharactersScenesNode } from './ExtractCharactersScenesNode';
import { GenerateImageNode } from './GenerateImageNode';
import { GenerateVideoNode } from './GenerateVideoNode';
import { GrsaiChatNode } from './GrsaiChatNode';
import { GenNode } from './GenNode';
import { GrsaiImageNode } from './GrsaiImageNode';
import { IntelligentEpisodeNode } from './IntelligentEpisodeNode';
import { ImageCompareNode } from './ImageCompareNode';
import { InputImageNode } from './InputImageNode';
import { LocalSaveNode } from './LocalSaveNode';
import { NovelInputNode } from './NovelInputNode';
import { NineGridSplitterNode } from './NineGridSplitterNode';
import { NineGridReferenceMapNode } from './NineGridReferenceMapNode';
import { NineGridGenerateNode } from './NineGridGenerateNode';
import { NineGridBoardNode } from './NineGridBoardNode';
import { PreviewNode } from './PreviewNode';
import { ScriptBeatNode } from './ScriptBeatNode';
import { StoryboardNode } from './StoryboardNode';
import { TextNode } from './TextNode';
import { VideoAnalyzeNode } from './VideoAnalyzeNode';
import { VideoInputNode } from './VideoInputNode';
import { CameraNode } from './CameraNode';
import type { GraphNodeByType } from '../../domains/types/graphTypes';
import type { NodeType } from '../types';
import type { NodeRenderContext } from './nodeRendererTypes';

type NodeRendererFn = (ctx: NodeRenderContext) => React.ReactNode;

const renderInputImage: NodeRendererFn = ({
  node,
  theme,
  view,
  isPerformanceMode,
  runtime,
  data,
  handlers,
}) => (
  <InputImageNode
    node={node}
    theme={theme}
    view={view}
    isPerformanceMode={isPerformanceMode}
    isVideoUrl={data.isVideoUrl}
    handleDrop={handlers.handleDrop}
    handleDragOver={handlers.handleDragOver}
    handleDragLeave={handlers.handleDragLeave}
    handleInputImageRightClick={handlers.handleInputImageRightClick}
    handleFileUpload={handlers.handleFileUpload}
    setNodes={runtime.setNodes}
  />
);

const renderVideoInput: NodeRendererFn = ({ node, theme, handlers }) => (
  <VideoInputNode
    node={node}
    theme={theme}
    handleVideoDrop={handlers.handleVideoDrop}
    handleDragOver={handlers.handleDragOver}
    handleDragLeave={handlers.handleDragLeave}
    handleVideoFileUpload={handlers.handleVideoFileUpload}
    handleAutoExtractKeyframes={handlers.handleAutoExtractKeyframes}
    handleSmartExtractKeyframes={handlers.handleSmartExtractKeyframes}
    handleToggleKeyframe={handlers.handleToggleKeyframe}
    openFrameContextMenu={handlers.openFrameContextMenu}
  />
);

const renderTextNode: NodeRendererFn = ({ node, theme, runtime }) => {
  const typedNode = node as GraphNodeByType<'text-node'>;
  return (
    <TextNode node={typedNode} theme={theme} updateNodeSettings={runtime.updateNodeSettings} />
  );
};

const renderGrsaiChatNode: NodeRendererFn = ({ node, theme, runtime, readModel }) => {
  const typedNode = node as GraphNodeByType<'grsai-chat'>;
  return (
    <GrsaiChatNode node={typedNode} theme={theme} updateNodeSettings={runtime.updateNodeSettings} />
  );
};

const renderCodeProxyChatNode: NodeRendererFn = ({ node, theme, runtime }) => {
  const typedNode = node as GraphNodeByType<'codeproxy-chat'>;
  return (
    <CodeProxyChatNode
      node={typedNode}
      theme={theme}
      updateNodeSettings={runtime.updateNodeSettings}
    />
  );
};

const renderScriptBeatNode: NodeRendererFn = ({ node, theme, runtime, readModel, data }) => {
  const typedNode = node as GraphNodeByType<'script-beat'>;
  return (
    <ScriptBeatNode
      node={typedNode}
      theme={theme}
      apiConfigs={data.getApiConfigs()}
      apiConfigsMap={data.getApiConfigsMap()}
      updateNodeSettings={runtime.updateNodeSettings}
      getConnectedTextNodes={readModel.getConnectedTextNodes}
      getInputConnections={readModel.getInputConnections}
      getOutputConnections={readModel.getOutputConnections}
      getConnectedSourceNodeByType={readModel.getConnectedSourceNodeByType}
      setSettingsOpen={data.setSettingsOpen}
    />
  );
};

const renderElementExtractNode: NodeRendererFn = ({ node, theme, runtime, readModel, data }) => {
  const typedNode = node as GraphNodeByType<'element-extract'>;
  return (
    <ElementExtractNode
      node={typedNode}
      theme={theme}
      apiConfigs={data.getApiConfigs()}
      apiConfigsMap={data.getApiConfigsMap()}
      updateNodeSettings={runtime.updateNodeSettings}
      getConnectedTextNodes={readModel.getConnectedTextNodes}
      getInputConnections={readModel.getInputConnections}
      getOutputConnections={readModel.getOutputConnections}
      getConnectedSourceNodeByType={readModel.getConnectedSourceNodeByType}
      setSettingsOpen={data.setSettingsOpen}
    />
  );
};

const renderIntelligentEpisodeNode: NodeRendererFn = ({
  node,
  theme,
  runtime,
  readModel,
  data,
}) => {
  const typedNode = node as GraphNodeByType<'intelligent-episode'>;
  return (
    <IntelligentEpisodeNode
      node={typedNode}
      theme={theme}
      apiConfigs={data.getApiConfigs()}
      apiConfigsMap={data.getApiConfigsMap()}
      updateNodeSettings={runtime.updateNodeSettings}
      getConnectedTextNodes={readModel.getConnectedTextNodes}
      getInputConnections={readModel.getInputConnections}
      getOutputConnections={readModel.getOutputConnections}
      getConnectedSourceNodeByType={readModel.getConnectedSourceNodeByType}
      setSettingsOpen={data.setSettingsOpen}
    />
  );
};

const renderEpisodeSplitterNode: NodeRendererFn = ({ node, theme, runtime, readModel }) => {
  const typedNode = node as GraphNodeByType<'episode-splitter'>;
  return (
    <EpisodeSplitterNode
      node={typedNode}
      theme={theme}
      updateNodeSettings={runtime.updateNodeSettings}
      getConnectedTextNodes={readModel.getConnectedTextNodes}
      getInputConnections={readModel.getInputConnections}
      addNode={runtime.addNode as any}
    />
  );
};

const renderAssetSplitterNode: NodeRendererFn = ({ node, theme, runtime, readModel }) => {
  const typedNode = node as GraphNodeByType<'asset-splitter'>;
  return (
    <AssetSplitterNode
      node={typedNode}
      theme={theme}
      updateNodeSettings={runtime.updateNodeSettings}
      getConnectedTextNodes={readModel.getConnectedTextNodes}
      getInputConnections={readModel.getInputConnections}
      addNode={runtime.addNode as any}
    />
  );
};

const renderAssetBatchGenerateNode: NodeRendererFn = ({
  node,
  theme,
  runtime,
  readModel,
  data,
}) => {
  const typedNode = node as GraphNodeByType<'asset-batch-generate'>;
  return (
    <AssetBatchGenerateNode
      node={typedNode}
      theme={theme}
      apiConfigs={data.getApiConfigs()}
      history={data.getHistory()}
      updateNodeSettings={runtime.updateNodeSettings}
      getConnectedTextNodes={readModel.getConnectedTextNodes}
      getInputConnections={readModel.getInputConnections}
      getConnectedSourceNodeByType={readModel.getConnectedSourceNodeByType as any}
      startGeneration={runtime.startGeneration}
      addNode={runtime.addNode}
      setLightboxItem={data.setLightboxItem}
      setLightboxOpen={data.setLightboxOpen}
    />
  );
};

const renderNineGridSplitterNode: NodeRendererFn = ({ node, theme, runtime, readModel }) => {
  const typedNode = node as GraphNodeByType<'nine-grid-splitter'>;
  return (
    <NineGridSplitterNode
      node={typedNode}
      theme={theme}
      updateNodeSettings={runtime.updateNodeSettings}
      getConnectedTextNodes={readModel.getConnectedTextNodes}
      getInputConnections={readModel.getInputConnections}
      addNode={runtime.addNode as any}
    />
  );
};

const renderNineGridGenerateNode: NodeRendererFn = ({ node, theme, runtime, readModel, data }) => {
  const typedNode = node as GraphNodeByType<'nine-grid-generate'>;
  return (
    <NineGridGenerateNode
      node={typedNode}
      theme={theme}
      apiConfigs={data.getApiConfigs()}
      history={data.getHistory()}
      updateNodeSettings={runtime.updateNodeSettings}
      getConnectedTextNodes={readModel.getConnectedTextNodes}
      getInputConnections={readModel.getInputConnections}
      getConnectedSourceNodeByType={readModel.getConnectedSourceNodeByType}
      getNodeById={readModel.getNodeById}
      startGeneration={runtime.startGeneration}
      addNode={runtime.addNode}
      setLightboxItem={data.setLightboxItem}
      setLightboxOpen={data.setLightboxOpen}
    />
  );
};

const renderNineGridReferenceMapNode: NodeRendererFn = ({ node, theme, runtime, readModel }) => {
  const typedNode = node as GraphNodeByType<'nine-grid-reference-map'>;
  return (
    <NineGridReferenceMapNode
      node={typedNode}
      theme={theme}
      updateNodeSettings={runtime.updateNodeSettings}
      getConnectedTextNodes={readModel.getConnectedTextNodes}
      getInputConnections={readModel.getInputConnections}
      getNodeById={readModel.getNodeById}
    />
  );
};

const renderNineGridBoardNode: NodeRendererFn = ({ node, theme, runtime, data }) => {
  const typedNode = node as GraphNodeByType<'nine-grid-board'>;
  return (
    <NineGridBoardNode
      node={typedNode}
      theme={theme}
      connectedImages={data.connectedImages}
      updateNodeSettings={runtime.updateNodeSettings}
      addNode={runtime.addNode}
      setLightboxItem={data.setLightboxItem}
      setLightboxOpen={data.setLightboxOpen}
    />
  );
};

const renderCameraNode: NodeRendererFn = ({ node, theme, runtime }) => {
  const typedNode = node as GraphNodeByType<'camera-node'>;
  return (
    <CameraNode node={typedNode} theme={theme} updateNodeSettings={runtime.updateNodeSettings} />
  );
};

const renderNovelInput: NodeRendererFn = ({ node, theme, runtime, data }) => {
  const typedNode = node as GraphNodeByType<'novel-input'>;
  return (
    <NovelInputNode
      node={typedNode}
      theme={theme}
      updateNodeSettings={runtime.updateNodeSettings}
      apiConfigs={data.getApiConfigs()}
      setNodes={runtime.setNodes}
      setConnections={runtime.setConnections}
    />
  );
};

const renderExtractCharactersScenes: NodeRendererFn = ({
  node,
  theme,
  runtime,
  data,
  readModel,
}) => {
  const typedNode = node as GraphNodeByType<'extract-characters-scenes'>;
  return (
    <ExtractCharactersScenesNode
      node={typedNode}
      theme={theme}
      apiConfigs={data.getApiConfigs()}
      apiConfigsMap={data.getApiConfigsMap()}
      updateNodeSettings={runtime.updateNodeSettings}
      getConnectedSourceNodeByType={readModel.getConnectedSourceNodeByType}
      generateFullWorkflow={data.generateFullWorkflow}
    />
  );
};

const renderDescriptionNode: NodeRendererFn = ({ node, theme, runtime, data }) => {
  const typedNode = node as GraphNodeByType<'character-description' | 'scene-description'>;
  return (
    <DescriptionNode
      node={typedNode}
      theme={theme}
      apiConfigs={data.getApiConfigs()}
      updateNodeSettings={runtime.updateNodeSettings}
      setSettingsOpen={data.setSettingsOpen}
      setNodes={runtime.setNodes}
      setConnections={runtime.setConnections}
      filterScenePrompt={data.filterScenePrompt}
      filterCharacterPrompt={data.filterCharacterPrompt}
      getStylePrefix={data.getStylePrefix}
    />
  );
};

const renderCreateEntityNode: NodeRendererFn = ({ node, theme, runtime, data, readModel }) => {
  const typedNode = node as GraphNodeByType<'create-character' | 'create-scene'>;
  return (
    <CreateEntityNode
      node={typedNode}
      theme={theme}
      updateNodeSettings={runtime.updateNodeSettings}
      apiConfigs={data.getApiConfigs()}
      getConnectedSourceNodeByType={readModel.getConnectedSourceNodeByType}
      history={data.getHistory()}
      characterLibrary={data.getCharacterLibrary()}
      setCharacterLibrary={data.setCharacterLibrary}
      setSettingsOpen={data.setSettingsOpen}
      createCharacterEndpoint={data.createCharacterEndpoint}
    />
  );
};

const renderGenerateVideoNode: NodeRendererFn = ({ node, theme, runtime, data, readModel }) => {
  const typedNode = node as GraphNodeByType<'generate-character-video' | 'generate-scene-video'>;
  return (
    <GenerateVideoNode
      node={typedNode}
      theme={theme}
      getConnectedSourceNodeByType={readModel.getConnectedSourceNodeByType}
      apiConfigs={data.getApiConfigs()}
      apiConfigsMap={data.getApiConfigsMap()}
      setSettingsOpen={data.setSettingsOpen}
      updateNodeSettings={runtime.updateNodeSettings}
      startGeneration={runtime.startGeneration}
      setHistory={data.setHistory}
      setLightboxItem={data.setLightboxItem}
      setLightboxOpen={data.setLightboxOpen}
      screenToWorld={data.screenToWorld}
      addNode={runtime.addNode}
    />
  );
};

const renderGenerateImageNode: NodeRendererFn = ({ node, theme, runtime, data, readModel }) => {
  const typedNode = node as GraphNodeByType<'generate-character-image' | 'generate-scene-image'>;
  return (
    <GenerateImageNode
      node={typedNode}
      theme={theme}
      apiConfigs={data.getApiConfigs()}
      apiConfigsMap={data.getApiConfigsMap()}
      getUpstreamNodeByType={readModel.getUpstreamNodeByType}
      setSettingsOpen={data.setSettingsOpen}
      updateNodeSettings={runtime.updateNodeSettings}
      filterScenePrompt={data.filterScenePrompt}
      filterCharacterPrompt={data.filterCharacterPrompt}
      startGeneration={runtime.startGeneration}
      setLightboxItem={data.setLightboxItem}
      setLightboxOpen={data.setLightboxOpen}
      screenToWorld={data.screenToWorld}
      addNode={runtime.addNode}
    />
  );
};

const renderGrsaiImageNode: NodeRendererFn = ({ node, theme, runtime, data, readModel }) => {
  const typedNode = node as GraphNodeByType<'grsai-image'>;
  return (
    <GrsaiImageNode
      node={typedNode}
      theme={theme}
      connectedImages={data.connectedImages}
      connectedTexts={readModel.getConnectedTextNodes(node.id)}
      updateNodeSettings={runtime.updateNodeSettings}
      setNodes={runtime.setNodes}
      setLightboxItem={data.setLightboxItem}
      setLightboxOpen={data.setLightboxOpen}
      addNode={runtime.addNode}
    />
  );
};

const renderVideoAnalyzeNode: NodeRendererFn = ({
  node,
  theme,
  runtime,
  data,
  readModel,
  handlers,
}) => {
  const typedNode = node as GraphNodeByType<'video-analyze'>;
  return (
    <VideoAnalyzeNode
      node={typedNode}
      theme={theme}
      apiConfigs={data.getApiConfigs()}
      getConnectedVideoInputNode={readModel.getConnectedVideoInputNode}
      handleAutoVideoAnalysis={handlers.handleAutoVideoAnalysis}
      handleGeneratePrompts={handlers.handleGeneratePrompts}
      updateNodeSettings={runtime.updateNodeSettings}
      setNodes={runtime.setNodes}
      setConnections={runtime.setConnections}
    />
  );
};

const renderStoryboardNode: NodeRendererFn = ({
  node,
  theme,
  runtime,
  data,
  readModel,
  ui,
  handlers,
}) => {
  const typedNode = node as GraphNodeByType<'storyboard-node'>;
  return (
    <StoryboardNode
      node={typedNode}
      theme={theme}
      apiConfigs={data.getApiConfigs()}
      activeShot={ui.activeShot}
      setActiveShot={ui.setActiveShot}
      setIsMouseOverStoryboard={ui.setIsMouseOverStoryboard}
      getConnectedVideoAnalyzeNode={readModel.getConnectedVideoAnalyzeNode}
      importShotsFromAnalysis={handlers.importShotsFromAnalysis}
      getDefaultDurationForModel={data.getDefaultDurationForModel}
      getDefaultDurationsForModel={data.getDefaultDurationsForModel}
      updateShot={runtime.updateShot}
      generateSingleShot={handlers.generateSingleShot}
      deleteShot={handlers.deleteShot}
      addEmptyShot={handlers.addEmptyShot}
      characterLibrary={data.getCharacterLibrary()}
      characterReferenceBarExpanded={ui.characterReferenceBarExpanded}
      setCharacterReferenceBarExpanded={ui.setCharacterReferenceBarExpanded}
      setCharactersOpen={ui.setCharactersOpen}
    />
  );
};

const renderImageCompareNode: NodeRendererFn = ({ node, readModel }) => {
  const img1 = readModel.getConnectedImageForInput?.(node.id, 'image-1') || null;
  const img2 = readModel.getConnectedImageForInput?.(node.id, 'image-2') || null;
  return <ImageCompareNode img1={img1} img2={img2} />;
};

const renderPreviewNode: NodeRendererFn = ({
  node,
  theme,
  view,
  isPerformanceMode,
  runtime,
  readModel,
  data,
  ui,
  handlers,
}) => (
  <PreviewNode
    node={node}
    theme={theme}
    view={view}
    connectedImages={data.connectedImages}
    connectedTexts={readModel.getConnectedTextNodes(node.id)}
    handlePreviewRightClick={handlers.handlePreviewRightClick}
    setLightboxItem={data.setLightboxItem}
    isVideoUrl={data.isVideoUrl}
    setNodes={runtime.setNodes}
    getImageDimensions={handlers.getImageDimensions}
    addNode={runtime.addNode}
    setChatFiles={ui.setChatFiles}
    setIsChatOpen={ui.setIsChatOpen}
    isPerformanceMode={isPerformanceMode}
  />
);

const renderLocalSaveNode: NodeRendererFn = ({ node, theme, runtime, data }) => {
  const typedNode = node as GraphNodeByType<'local-save'>;
  return (
    <LocalSaveNode
      node={typedNode}
      theme={theme}
      updateNodeSettings={runtime.updateNodeSettings}
      savedFolderHistory={data.savedFolderHistory}
      connectedImages={data.connectedImages}
      isVideoUrl={data.isVideoUrl}
      addFolderToHistory={data.addFolderToHistory}
    />
  );
};

const renderGenNode: NodeRendererFn = ({ node, theme, runtime, readModel, data, ui, handlers }) => (
  <GenNode
    node={node as GraphNodeByType<'gen-image' | 'gen-video'>}
    theme={theme}
    connectedImages={data.connectedImages}
    apiConfigs={data.getApiConfigs()}
    apiConfigsMap={data.getApiConfigsMap()}
    history={data.getHistory()}
    nodeTimers={data.nodeTimers}
    characterLibrary={data.getCharacterLibrary()}
    characterReferenceBarExpanded={ui.characterReferenceBarExpanded}
    setCharacterReferenceBarExpanded={ui.setCharacterReferenceBarExpanded}
    setCharactersOpen={ui.setCharactersOpen}
    updateNodeSettings={runtime.updateNodeSettings}
    setActiveDropdown={ui.setActiveDropdown}
    activeDropdown={ui.activeDropdown}
    getStatusColor={data.getStatusColor}
    getConnectedImageForInput={readModel.getConnectedImageForInput}
    getPrimaryInputSourceNode={readModel.getPrimaryInputSourceNode}
    getInputConnections={readModel.getInputConnections}
    getNodeById={readModel.getNodeById}
    setConnections={runtime.setConnections}
    isNanoBanana2={data.isNanoBanana2}
    promptLibrary={data.getPromptLibrary()}
    promptLibraryCollapsed={data.promptLibraryCollapsed}
    promptLibraryEditorOpen={data.promptLibraryEditorOpen}
    promptLibraryForm={data.getPromptLibraryForm()}
    setPromptLibraryCollapsed={data.setPromptLibraryCollapsed}
    setPromptLibraryEditorOpen={data.setPromptLibraryEditorOpen}
    setPromptLibraryForm={data.setPromptLibraryForm}
    addPromptLibraryItem={handlers.addPromptLibraryItem}
    applyLibraryPrompt={handlers.applyLibraryPrompt}
    removePromptLibraryItem={handlers.removePromptLibraryItem}
    getConnectedTextNodes={readModel.getConnectedTextNodes}
    startGeneration={runtime.startGeneration}
  />
);

const NODE_RENDERERS: Partial<Record<NodeType, NodeRendererFn>> = {
  'input-image': renderInputImage,
  'video-input': renderVideoInput,
  'text-node': renderTextNode,
  'grsai-chat': renderGrsaiChatNode,
  'codeproxy-chat': renderCodeProxyChatNode,
  'script-beat': renderScriptBeatNode,
  'element-extract': renderElementExtractNode,
  'intelligent-episode': renderIntelligentEpisodeNode,
  'episode-splitter': renderEpisodeSplitterNode,
  'asset-splitter': renderAssetSplitterNode,
  'asset-batch-generate': renderAssetBatchGenerateNode,
  'nine-grid-splitter': renderNineGridSplitterNode,
  'nine-grid-reference-map': renderNineGridReferenceMapNode,
  'nine-grid-generate': renderNineGridGenerateNode,
  'nine-grid-board': renderNineGridBoardNode,
  'novel-input': renderNovelInput,
  'extract-characters-scenes': renderExtractCharactersScenes,
  'character-description': renderDescriptionNode,
  'scene-description': renderDescriptionNode,
  'create-character': renderCreateEntityNode,
  'create-scene': renderCreateEntityNode,
  'generate-character-video': renderGenerateVideoNode,
  'generate-scene-video': renderGenerateVideoNode,
  'generate-character-image': renderGenerateImageNode,
  'generate-scene-image': renderGenerateImageNode,
  'grsai-image': renderGrsaiImageNode,
  'video-analyze': renderVideoAnalyzeNode,
  'storyboard-node': renderStoryboardNode,
  'image-compare': renderImageCompareNode,
  preview: renderPreviewNode,
  'local-save': renderLocalSaveNode,
  'gen-image': renderGenNode,
  'gen-video': renderGenNode,
  'camera-node': renderCameraNode,
};

export const renderNodeByType = (type: NodeType, ctx: NodeRenderContext) => {
  const renderer = NODE_RENDERERS[type];
  return renderer ? renderer(ctx) : null;
};
