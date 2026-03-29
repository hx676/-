import type { MouseEvent, MouseEventHandler } from 'react';
import { Sidebar } from './Sidebar';
import { HistoryPanel } from '../Panels/HistoryPanel';
import { CharactersPanel } from '../Panels/CharactersPanel';
import { ChatSidebarPanel } from '../Panels/ChatSidebarPanel';
import type { HistoryItem as HistoryItemType } from '../../domains/types/historyTypes';
import type { ApiConfig } from '../../stores/apiConfigStore';
import type { CharacterLibraryItem } from '../../stores/characterStore';
import type { IconsMap } from '../../constants/icons';

type Updater<T> = T | ((prev: T) => T);

type PanelsAreaProps = {
  theme: string;
  activeTool: string;
  setActiveTool: (updater: Updater<string>) => void;
  historyOpen: boolean;
  setHistoryOpen: (updater: Updater<boolean>) => void;
  charactersOpen: boolean;
  setCharactersOpen: (updater: Updater<boolean>) => void;
  isChatOpen: boolean;
  setIsChatOpen: (updater: Updater<boolean>) => void;
  onAutoArrangeNodes: () => void;
  onSaveProject: () => void;
  onLoadProject: () => void;
  onImportWorkflow: () => void;
  historyPerformanceMode: string;
  setHistoryPerformanceMode: (updater: Updater<string>) => void;
  setHistory: (updater: Updater<HistoryItemType[]>) => void;
  history: HistoryItemType[];
  lightboxItem: HistoryItemType | null;
  setLightboxItem: (updater: Updater<HistoryItemType | null>) => void;
  deleteHistoryItem: (id: string) => void;
  handleHistoryRightClick: (
    event: MouseEvent<HTMLDivElement>,
    item: HistoryItemType,
    imgUrl?: string,
    idx?: number,
  ) => void;
  pollVeoJob: (...args: unknown[]) => void;
  pollSoraJob: (...args: unknown[]) => void;
  setBatchModalOpen: (updater: Updater<boolean>) => void;
  setBatchSelectedIds: (updater: Updater<Set<string>>) => void;
  apiConfigs: ApiConfig[];
  setCreateCharacterEndpoint: (value: string) => void;
  setCreateCharacterOpen: (value: boolean) => void;
  characterLibrary: CharacterLibraryItem[];
  setCharacterLibrary: (updater: Updater<CharacterLibraryItem[]>) => void;
  icons: IconsMap;
  handleChatResizeStart: MouseEventHandler<HTMLDivElement>;
  getStatusColor: (modelId: string) => string;
  sendChatMessage: () => void;
};

export function PanelsArea({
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
}: PanelsAreaProps) {
  return (
    <>
      <Sidebar
        theme={theme}
        activeTool={activeTool}
        setActiveTool={setActiveTool}
        historyOpen={historyOpen}
        setHistoryOpen={setHistoryOpen}
        charactersOpen={charactersOpen}
        setCharactersOpen={setCharactersOpen}
        isChatOpen={isChatOpen}
        setIsChatOpen={setIsChatOpen}
        onAutoArrangeNodes={onAutoArrangeNodes}
        onSaveProject={onSaveProject}
        onLoadProject={onLoadProject}
        onImportWorkflow={onImportWorkflow}
      />

      <HistoryPanel
        historyOpen={historyOpen}
        theme={theme}
        historyPerformanceMode={historyPerformanceMode}
        setHistoryPerformanceMode={setHistoryPerformanceMode}
        setHistory={setHistory}
        history={history}
        lightboxItem={lightboxItem}
        setLightboxItem={setLightboxItem}
        deleteHistoryItem={deleteHistoryItem}
        handleHistoryRightClick={handleHistoryRightClick}
        pollVeoJob={pollVeoJob}
        pollSoraJob={pollSoraJob}
        setBatchModalOpen={setBatchModalOpen}
        setBatchSelectedIds={setBatchSelectedIds}
        setHistoryOpen={setHistoryOpen}
        icons={icons}
      />

      <CharactersPanel
        charactersOpen={charactersOpen}
        theme={theme}
        apiConfigs={apiConfigs}
        setCreateCharacterEndpoint={setCreateCharacterEndpoint}
        setCreateCharacterOpen={setCreateCharacterOpen}
        setCharactersOpen={setCharactersOpen}
        characterLibrary={characterLibrary}
        setCharacterLibrary={setCharacterLibrary}
        icons={icons}
      />

      <ChatSidebarPanel
        theme={theme}
        handleChatResizeStart={handleChatResizeStart}
        apiConfigs={apiConfigs}
        getStatusColor={getStatusColor}
        sendChatMessage={sendChatMessage}
      />
    </>
  );
}
