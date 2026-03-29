import { Modal } from '../Common/Modal';
import { Lightbox } from '../Common/Lightbox';
import { CreateCharacterModal } from '../Modals/CreateCharacterModal';
import { BatchHistoryModal } from '../Modals/BatchHistoryModal';
import { NodePickerModal } from '../Modals/NodePickerModal';
import { ApiSettingsPanel } from '../Panels/ApiSettingsPanel';
import { NODE_MENU_ITEMS } from '../../nodes/registry';
import type { ApiConfig, ApiStatusEntry } from '../../stores/apiConfigStore';
import type { HistoryItem as HistoryItemType } from '../../domains/types/historyTypes';
import type { IconsMap } from '../../constants/icons';

type Updater<T> = T | ((prev: T) => T);

type ModalsAreaProps = {
  theme: string;
  settingsOpen: boolean;
  setSettingsOpen: (updater: Updater<boolean>) => void;
  jimengUseLocalFile: boolean;
  setJimengUseLocalFile: (value: boolean) => void;
  apiConfigs: ApiConfig[];
  addNewModel: () => void;
  updateApiConfig: (id: string, updates: Partial<ApiConfig>) => void;
  deleteApiConfig: (id: string) => void;
  testApiConnection: (id: string) => void;
  apiTesting: string | null;
  apiStatus: Record<string, ApiStatusEntry | undefined>;
  getStatusColor: (id: string) => string;
  setApiConfigs: (updater: ApiConfig[] | ((prev: ApiConfig[]) => ApiConfig[])) => void;
  lightboxItem: HistoryItemType | null;
  setLightboxItem: (updater: Updater<HistoryItemType | null>) => void;
  setHistory: (updater: Updater<HistoryItemType[]>) => void;
  createCharacterOpen: boolean;
  setCreateCharacterOpen: (value: boolean) => void;
  createCharacterVideoSourceType: string;
  setCreateCharacterVideoSourceType: (value: string) => void;
  setCreateCharacterSelectedTaskId: (value: string) => void;
  setCreateCharacterVideoUrl: (value: string) => void;
  setCreateCharacterVideoError: (value: string | null) => void;
  createCharacterVideoUrl: string;
  createCharacterSelectedTaskId: string;
  createCharacterHistoryDropdownOpen: boolean;
  setCreateCharacterHistoryDropdownOpen: (value: boolean) => void;
  history: HistoryItemType[];
  historyMap: Map<string, HistoryItemType>;
  createCharacterVideoError: string | null;
  createCharacterStartSecond: number;
  setCreateCharacterStartSecond: (value: number) => void;
  createCharacterEndSecond: number;
  setCreateCharacterEndSecond: (value: number) => void;
  createCharacterEndpoint: string;
  setCreateCharacterEndpoint: (value: string) => void;
  createCharacter: (...args: unknown[]) => Promise<unknown> | void;
  createCharacterSubmitting: boolean;
  setCreateCharacterSubmitting: (value: boolean) => void;
  icons: IconsMap;
  batchModalOpen: boolean;
  setBatchModalOpen: (updater: Updater<boolean>) => void;
  setBatchSelectedIds: (updater: Updater<Set<string>>) => void;
  batchSelectedIds: Set<string>;
  nodePicker: {
    visible: boolean;
    x: number;
    y: number;
    worldX?: number;
    worldY?: number;
    sourceNodeId?: string;
    targetNodeId?: string;
    inputType?: string;
  };
  setNodePicker: (updater: Updater<any>) => void;
  screenToWorld: (x: number, y: number) => { x: number; y: number };
  isVideoUrl: (url?: string) => boolean;
  getImageDimensions: (url: string) => Promise<{ w: number; h: number }>;
  addNode: (...args: unknown[]) => void;
};

export function ModalsArea({
  theme,
  settingsOpen,
  setSettingsOpen,
  jimengUseLocalFile,
  setJimengUseLocalFile,
  apiConfigs,
  addNewModel,
  updateApiConfig,
  deleteApiConfig,
  testApiConnection,
  apiTesting,
  apiStatus,
  getStatusColor,
  setApiConfigs,
  lightboxItem,
  setLightboxItem,
  setHistory,
  createCharacterOpen,
  setCreateCharacterOpen,
  createCharacterVideoSourceType,
  setCreateCharacterVideoSourceType,
  setCreateCharacterSelectedTaskId,
  setCreateCharacterVideoUrl,
  setCreateCharacterVideoError,
  createCharacterVideoUrl,
  createCharacterSelectedTaskId,
  createCharacterHistoryDropdownOpen,
  setCreateCharacterHistoryDropdownOpen,
  history,
  historyMap,
  createCharacterVideoError,
  createCharacterStartSecond,
  setCreateCharacterStartSecond,
  createCharacterEndSecond,
  setCreateCharacterEndSecond,
  createCharacterEndpoint,
  setCreateCharacterEndpoint,
  createCharacter,
  createCharacterSubmitting,
  setCreateCharacterSubmitting,
  icons,
  batchModalOpen,
  setBatchModalOpen,
  setBatchSelectedIds,
  batchSelectedIds,
  nodePicker,
  setNodePicker,
  screenToWorld,
  isVideoUrl,
  getImageDimensions,
  addNode,
}: ModalsAreaProps) {
  return (
    <>
      <NodePickerModal
        open={nodePicker.visible}
        theme={theme}
        items={NODE_MENU_ITEMS as any}
        onClose={() => setNodePicker((prev: any) => ({ ...prev, visible: false }))}
        onSelect={(item) => {
          addNode(
            item.type,
            nodePicker.worldX,
            nodePicker.worldY,
            nodePicker.sourceNodeId,
            undefined,
            undefined,
            nodePicker.targetNodeId,
            nodePicker.inputType,
          );
          setNodePicker((prev: any) => ({ ...prev, visible: false }));
        }}
      />

      <Lightbox
        item={lightboxItem}
        onClose={() => setLightboxItem(null)}
        onNavigate={(newIndex) => {
          if (
            lightboxItem &&
            lightboxItem.mjImages &&
            lightboxItem.mjImages.length > newIndex &&
            newIndex >= 0
          ) {
            const validIndex = Math.max(0, Math.min(newIndex, lightboxItem.mjImages.length - 1));
            setHistory((prev) =>
              prev.map((hItem) =>
                hItem.id === lightboxItem.id
                  ? {
                      ...hItem,
                      url: lightboxItem.mjImages[validIndex],
                      selectedMjImageIndex: validIndex,
                    }
                  : hItem,
              ),
            );
            setLightboxItem({
              ...lightboxItem,
              url: lightboxItem.mjImages[validIndex],
              selectedMjImageIndex: validIndex,
            });
          }
        }}
      />

      <Modal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="模型接口配置"
        theme={theme}
        className="w-[860px] max-w-[94vw]"
      >
        <ApiSettingsPanel
          theme={theme}
          jimengUseLocalFile={jimengUseLocalFile}
          setJimengUseLocalFile={setJimengUseLocalFile}
          onClose={() => setSettingsOpen(false)}
        />
      </Modal>

      <CreateCharacterModal
        createCharacterOpen={createCharacterOpen}
        theme={theme}
        setCreateCharacterOpen={setCreateCharacterOpen}
        createCharacterVideoSourceType={createCharacterVideoSourceType}
        setCreateCharacterVideoSourceType={setCreateCharacterVideoSourceType}
        setCreateCharacterSelectedTaskId={setCreateCharacterSelectedTaskId}
        setCreateCharacterVideoUrl={setCreateCharacterVideoUrl}
        setCreateCharacterVideoError={setCreateCharacterVideoError}
        createCharacterVideoUrl={createCharacterVideoUrl}
        createCharacterSelectedTaskId={createCharacterSelectedTaskId}
        createCharacterHistoryDropdownOpen={createCharacterHistoryDropdownOpen}
        setCreateCharacterHistoryDropdownOpen={setCreateCharacterHistoryDropdownOpen}
        history={history}
        historyMap={historyMap}
        createCharacterVideoError={createCharacterVideoError}
        createCharacterStartSecond={createCharacterStartSecond}
        setCreateCharacterStartSecond={setCreateCharacterStartSecond}
        createCharacterEndSecond={createCharacterEndSecond}
        setCreateCharacterEndSecond={setCreateCharacterEndSecond}
        createCharacterEndpoint={createCharacterEndpoint}
        setCreateCharacterEndpoint={setCreateCharacterEndpoint}
        apiConfigs={apiConfigs}
        createCharacter={createCharacter}
        createCharacterSubmitting={createCharacterSubmitting}
        setCreateCharacterSubmitting={setCreateCharacterSubmitting}
        icons={icons}
      />

      <BatchHistoryModal
        batchModalOpen={batchModalOpen}
        theme={theme}
        setBatchModalOpen={setBatchModalOpen}
        setBatchSelectedIds={setBatchSelectedIds}
        batchSelectedIds={batchSelectedIds}
        history={history}
        setHistory={setHistory}
        setLightboxItem={setLightboxItem}
        screenToWorld={screenToWorld}
        isVideoUrl={isVideoUrl}
        getImageDimensions={getImageDimensions}
        addNode={addNode}
      />
    </>
  );
}
