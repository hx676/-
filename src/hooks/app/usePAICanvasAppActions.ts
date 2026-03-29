import { useCallback } from 'react';
import {
  sendChatMessage as sendChatMessageService,
  testApiConnection as testApiConnectionService,
} from '../../services/chat/chatService';
import type { ApiConfig, ApiStatusEntry } from '../../stores/apiConfigStore';
import type { HistoryItem } from '../../domains/types/historyTypes';
import type { ChatFile, ChatMessage, ChatSession } from '../../stores/chatStore';

type Updater<T> = T | ((prev: T) => T);
type ApiStatusMap = Record<string, ApiStatusEntry | undefined>;

type HistoryUpdater = HistoryItem[] | ((prev: HistoryItem[]) => HistoryItem[]);

type AppActionsParams = {
  isPerformanceMode: boolean;
  setTheme: (updater: Updater<string>) => void;
  setPerformanceMode: (updater: Updater<boolean>) => void;
  setNodes: (updater: unknown) => void;
  setConnections: (updater: unknown) => void;
  setLightboxItem: (value: HistoryItem | null) => void;
  setHistory: (updater: HistoryUpdater) => void;
  historyContextMenu: { item?: HistoryItem | null };
  setHistoryContextMenu: (value: {
    visible: boolean;
    x: number;
    y: number;
    item: HistoryItem | null;
  }) => void;
  apiConfigs: ApiConfig[];
  apiConfigsMap: Map<string, ApiConfig>;
  apiStatus: ApiStatusMap;
  setApiConfigs: (updater: ApiConfig[] | ((prev: ApiConfig[]) => ApiConfig[])) => void;
  setApiStatus: (updater: Updater<ApiStatusMap>) => void;
  setApiTesting: (updater: Updater<string | null>) => void;
  chatInput: string;
  chatFiles: ChatFile[];
  isChatSending: boolean;
  chatModel: string;
  currentChatId: string | null;
  chatSessions: ChatSession[];
  setCurrentChatId: (value: string | null) => void;
  setSettingsOpen: (value: boolean) => void;
  setChatInput: (value: string) => void;
  setChatFiles: (value: ChatFile[] | ((prev: ChatFile[]) => ChatFile[])) => void;
  setIsChatSending: (value: boolean) => void;
  addChatMessage: (sessionId: string, message: ChatMessage, options?: { title?: string }) => void;
};

export const usePAICanvasAppActions = ({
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
}: AppActionsParams) => {
  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, [setTheme]);

  const handleTogglePerformanceMode = useCallback(() => {
    setPerformanceMode(!isPerformanceMode);
  }, [isPerformanceMode, setPerformanceMode]);

  const handleClearCanvas = useCallback(() => {
    setNodes([]);
    setConnections([]);
  }, [setConnections, setNodes]);

  const setLightboxOpen = useCallback(
    (open: boolean) => {
      if (!open) setLightboxItem(null);
    },
    [setLightboxItem],
  );

  const deleteHistoryItem = useCallback(
    (id: string) => {
      setHistory((prev) => prev.filter((item) => item.id !== id));
      if (historyContextMenu.item && historyContextMenu.item.id === id) {
        setHistoryContextMenu({ visible: false, x: 0, y: 0, item: null });
      }
    },
    [historyContextMenu.item, setHistory, setHistoryContextMenu],
  );

  const addNewModel = useCallback(() => {
    const newConfig = {
      id: `custom-${Date.now()}`,
      provider: 'New Model',
      modelName: 'new-model-id',
      type: 'Chat',
      isCustom: true,
    };
    setApiConfigs([...apiConfigs, newConfig]);
  }, [apiConfigs, setApiConfigs]);

  const updateApiConfig = useCallback(
    (id: string, updates: Partial<ApiConfig>) => {
      setApiConfigs((prev) => prev.map((c) => (c.id === id ? { ...c, ...updates } : c)));
    },
    [setApiConfigs],
  );

  const deleteApiConfig = useCallback(
    (id: string) => {
      setApiConfigs((prev) => prev.filter((c) => c.id !== id));
    },
    [setApiConfigs],
  );

  const testApiConnection = useCallback(
    async (id: string) => {
      return testApiConnectionService({
        id,
        apiConfigsMap,
        setApiStatus,
        setApiTesting,
      });
    },
    [apiConfigsMap, setApiStatus, setApiTesting],
  );

  const getStatusColor = useCallback(
    (modelId: string) => {
      if (!modelId) return 'bg-zinc-600';
      const status = apiStatus[modelId];
      const statusValue = status?.status;
      if (statusValue === 'success') return 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.8)]';
      if (statusValue === 'error' || statusValue === 'failed') return 'bg-red-500';
      const config = apiConfigsMap.get(modelId);
      return config ? 'bg-zinc-400' : 'bg-zinc-700';
    },
    [apiConfigsMap, apiStatus],
  );

  const sendChatMessage = useCallback(async () => {
    return sendChatMessageService({
      chatInput,
      chatFiles,
      isChatSending,
      chatModel,
      apiConfigsMap,
      currentChatId,
      chatSessions,
      setCurrentChatId,
      setSettingsOpen,
      setChatInput,
      setChatFiles,
      setIsChatSending,
      addChatMessage,
    });
  }, [
    addChatMessage,
    apiConfigsMap,
    chatFiles,
    chatInput,
    chatModel,
    chatSessions,
    currentChatId,
    isChatSending,
    setChatFiles,
    setChatInput,
    setCurrentChatId,
    setIsChatSending,
    setSettingsOpen,
  ]);

  return {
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
  };
};
