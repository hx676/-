import { useMemo } from 'react';
import { useSettingsStore } from '../../stores/settingsStore';
import { useApiConfigStore } from '../../stores/apiConfigStore';
import { useProviderStore } from '../../stores/providerStore';
import { useModelStore } from '../../stores/modelStore';
import { useModelLibraryStore } from '../../stores/modelLibraryStore';
import { resolveApiConfigs } from '../../services/ai/registryResolver';
import { useUiStateStore } from '../../stores/uiStateStore';
import { useCharacterStore } from '../../stores/characterStore';
import { useProjectStore } from '../../stores/projectStore';
import { useHistoryStore } from '../../stores/historyStore';
import { useChatStore } from '../../stores/chatStore';

export const usePAICanvasStoreState = () => {
  const theme = useSettingsStore((s) => s.theme);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const isPerformanceMode = useSettingsStore((s) => s.isPerformanceMode);
  const setPerformanceMode = useSettingsStore((s) => s.setPerformanceMode);
  const jimengUseLocalFile = useSettingsStore((s) => s.jimengUseLocalFile);
  const setJimengUseLocalFile = useSettingsStore((s) => s.setJimengUseLocalFile);
  const projectName = useSettingsStore((s) => s.projectName);
  const setProjectName = useSettingsStore((s) => s.setProjectName);

  const legacyApiConfigs = useApiConfigStore((s) => s.apiConfigs);
  const setApiConfigs = useApiConfigStore((s) => s.setApiConfigs);
  const normalizeApiConfigs = useApiConfigStore((s) => s.normalizeApiConfigs);
  const apiTesting = useApiConfigStore((s) => s.apiTesting);
  const setApiTesting = useApiConfigStore((s) => s.setApiTesting);
  const apiStatus = useApiConfigStore((s) => s.apiStatus);
  const setApiStatus = useApiConfigStore((s) => s.setApiStatus);

  const providers = useProviderStore((s) => s.providers);
  const setProviders = useProviderStore((s) => s.setProviders);
  const upsertProvider = useProviderStore((s) => s.upsertProvider);
  const removeProvider = useProviderStore((s) => s.removeProvider);
  const resetProviders = useProviderStore((s) => s.resetProviders);

  const models = useModelStore((s) => s.models);
  const setModels = useModelStore((s) => s.setModels);
  const upsertModel = useModelStore((s) => s.upsertModel);
  const removeModel = useModelStore((s) => s.removeModel);
  const resetModels = useModelStore((s) => s.resetModels);

  const modelLibrary = useModelLibraryStore((s) => s.entries);
  const setModelLibrary = useModelLibraryStore((s) => s.setEntries);
  const upsertModelLibraryEntry = useModelLibraryStore((s) => s.upsertEntry);
  const removeModelLibraryEntry = useModelLibraryStore((s) => s.removeEntry);
  const resetModelLibrary = useModelLibraryStore((s) => s.resetEntries);

  const apiConfigs = useMemo(
    () => resolveApiConfigs(providers, models, legacyApiConfigs),
    [providers, models, legacyApiConfigs],
  );

  const isEditingProjectName = useUiStateStore((s) => s.isEditingProjectName);
  const setIsEditingProjectName = useUiStateStore((s) => s.setIsEditingProjectName);
  const progressState = useUiStateStore((s) => s.progressState);
  const setProgressState = useUiStateStore((s) => s.setProgressState);
  const lightboxItem = useUiStateStore((s) => s.lightboxItem);
  const setLightboxItem = useUiStateStore((s) => s.setLightboxItem);
  const contextMenu = useUiStateStore((s) => s.contextMenu);
  const setContextMenu = useUiStateStore((s) => s.setContextMenu);
  const historyContextMenu = useUiStateStore((s) => s.historyContextMenu);
  const setHistoryContextMenu = useUiStateStore((s) => s.setHistoryContextMenu);
  const activeShot = useUiStateStore((s) => s.activeShot);
  const setActiveShot = useUiStateStore((s) => s.setActiveShot);
  const frameContextMenu = useUiStateStore((s) => s.frameContextMenu);
  const setFrameContextMenu = useUiStateStore((s) => s.setFrameContextMenu);
  const previewContextMenu = useUiStateStore((s) => s.previewContextMenu);
  const setPreviewContextMenu = useUiStateStore((s) => s.setPreviewContextMenu);
  const inputImageContextMenu = useUiStateStore((s) => s.inputImageContextMenu);
  const setInputImageContextMenu = useUiStateStore((s) => s.setInputImageContextMenu);
  const selectionContextMenu = useUiStateStore((s) => s.selectionContextMenu);
  const setSelectionContextMenu = useUiStateStore((s) => s.setSelectionContextMenu);
  const nodePicker = useUiStateStore((s) => s.nodePicker);
  const setNodePicker = useUiStateStore((s) => s.setNodePicker);
  const settingsOpen = useUiStateStore((s) => s.settingsOpen);
  const setSettingsOpen = useUiStateStore((s) => s.setSettingsOpen);
  const charactersOpen = useUiStateStore((s) => s.charactersOpen);
  const setCharactersOpen = useUiStateStore((s) => s.setCharactersOpen);
  const batchModalOpen = useUiStateStore((s) => s.batchModalOpen);
  const setBatchModalOpen = useUiStateStore((s) => s.setBatchModalOpen);
  const activeTool = useUiStateStore((s) => s.activeTool);
  const setActiveTool = useUiStateStore((s) => s.setActiveTool);
  const activeDropdown = useUiStateStore((s) => s.activeDropdown);
  const setActiveDropdown = useUiStateStore((s) => s.setActiveDropdown);
  const isResizingChat = useUiStateStore((s) => s.isResizingChat);
  const setIsResizingChat = useUiStateStore((s) => s.setIsResizingChat);

  const characterLibrary = useCharacterStore((s) => s.characterLibrary);
  const setCharacterLibrary = useCharacterStore((s) => s.setCharacterLibrary);
  const createCharacterOpen = useCharacterStore((s) => s.createCharacterOpen);
  const setCreateCharacterOpen = useCharacterStore((s) => s.setCreateCharacterOpen);
  const createCharacterVideoSourceType = useCharacterStore((s) => s.createCharacterVideoSourceType);
  const setCreateCharacterVideoSourceType = useCharacterStore(
    (s) => s.setCreateCharacterVideoSourceType,
  );
  const createCharacterVideoUrl = useCharacterStore((s) => s.createCharacterVideoUrl);
  const setCreateCharacterVideoUrl = useCharacterStore((s) => s.setCreateCharacterVideoUrl);
  const createCharacterSelectedTaskId = useCharacterStore((s) => s.createCharacterSelectedTaskId);
  const setCreateCharacterSelectedTaskId = useCharacterStore(
    (s) => s.setCreateCharacterSelectedTaskId,
  );
  const createCharacterHistoryDropdownOpen = useCharacterStore(
    (s) => s.createCharacterHistoryDropdownOpen,
  );
  const setCreateCharacterHistoryDropdownOpen = useCharacterStore(
    (s) => s.setCreateCharacterHistoryDropdownOpen,
  );
  const createCharacterStartSecond = useCharacterStore((s) => s.createCharacterStartSecond);
  const setCreateCharacterStartSecond = useCharacterStore((s) => s.setCreateCharacterStartSecond);
  const createCharacterEndSecond = useCharacterStore((s) => s.createCharacterEndSecond);
  const setCreateCharacterEndSecond = useCharacterStore((s) => s.setCreateCharacterEndSecond);
  const createCharacterEndpoint = useCharacterStore((s) => s.createCharacterEndpoint);
  const setCreateCharacterEndpoint = useCharacterStore((s) => s.setCreateCharacterEndpoint);
  const createCharacterSubmitting = useCharacterStore((s) => s.createCharacterSubmitting);
  const setCreateCharacterSubmitting = useCharacterStore((s) => s.setCreateCharacterSubmitting);
  const createCharacterVideoError = useCharacterStore((s) => s.createCharacterVideoError);
  const setCreateCharacterVideoError = useCharacterStore((s) => s.setCreateCharacterVideoError);
  const characterReferenceBarExpanded = useCharacterStore((s) => s.characterReferenceBarExpanded);
  const setCharacterReferenceBarExpanded = useCharacterStore(
    (s) => s.setCharacterReferenceBarExpanded,
  );

  const promptLibrary = useProjectStore((s) => s.promptLibrary);
  const setPromptLibrary = useProjectStore((s) => s.setPromptLibrary);
  const promptLibraryForm = useProjectStore((s) => s.promptLibraryForm);
  const setPromptLibraryForm = useProjectStore((s) => s.setPromptLibraryForm);
  const promptLibraryCollapsed = useProjectStore((s) => s.promptLibraryCollapsed);
  const setPromptLibraryCollapsed = useProjectStore((s) => s.setPromptLibraryCollapsed);
  const promptLibraryEditorOpen = useProjectStore((s) => s.promptLibraryEditorOpen);
  const setPromptLibraryEditorOpen = useProjectStore((s) => s.setPromptLibraryEditorOpen);
  const savedFolderHistoryStore = useProjectStore((s) => s.savedFolderHistory);
  const setSavedFolderHistory = useProjectStore((s) => s.setSavedFolderHistory);

  const history = useHistoryStore((s) => s.history);
  const setHistory = useHistoryStore((s) => s.setHistory);
  const historyOpen = useHistoryStore((s) => s.historyOpen);
  const setHistoryOpen = useHistoryStore((s) => s.setHistoryOpen);
  const historyPerformanceMode = useHistoryStore((s) => s.historyPerformanceMode);
  const setHistoryPerformanceMode = useHistoryStore((s) => s.setHistoryPerformanceMode);
  const batchSelectedIds = useHistoryStore((s) => s.batchSelectedIds);
  const setBatchSelectedIds = useHistoryStore((s) => s.setBatchSelectedIds);

  const chatSessions = useChatStore((s) => s.sessions);
  const setChatSessions = useChatStore((s) => s.setSessions);
  const currentChatId = useChatStore((s) => s.currentSessionId);
  const setCurrentChatId = useChatStore((s) => s.setCurrentSession);
  const chatInput = useChatStore((s) => s.input);
  const setChatInput = useChatStore((s) => s.setInput);
  const isChatOpen = useChatStore((s) => s.isOpen);
  const setIsChatOpen = useChatStore((s) => s.setOpen);
  const setChatWidth = useChatStore((s) => s.setWidth);
  const chatFiles = useChatStore((s) => s.files);
  const setChatFiles = useChatStore((s) => s.setFiles);
  const chatModel = useChatStore((s) => s.model);
  const isChatSending = useChatStore((s) => s.isSending);
  const setIsChatSending = useChatStore((s) => s.setIsSending);
  const addChatMessage = useChatStore((s) => s.addMessage);

  return {
    theme,
    setTheme,
    isPerformanceMode,
    setPerformanceMode,
    jimengUseLocalFile,
    setJimengUseLocalFile,
    projectName,
    setProjectName,
    apiConfigs,
    legacyApiConfigs,
    setApiConfigs,
    normalizeApiConfigs,
    apiTesting,
    setApiTesting,
    apiStatus,
    setApiStatus,
    providers,
    setProviders,
    upsertProvider,
    removeProvider,
    resetProviders,
    models,
    setModels,
    upsertModel,
    removeModel,
    resetModels,
    modelLibrary,
    setModelLibrary,
    upsertModelLibraryEntry,
    removeModelLibraryEntry,
    resetModelLibrary,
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
  };
};
