import { blobToDataURL, getBlobFromUrl } from '../services/utils/imageUtils';
import { exportProjectViaBackend } from '../api/projects';
import type { GraphConnection, GraphNode } from '../domains/types/graphTypes';
import type { HistoryItem } from '../domains/types/historyTypes';
import type { ChatSession } from '../stores/chatStore';
import type { CharacterLibraryItem } from '../stores/characterStore';

type Updater<T> = T | ((prev: T) => T);

type ViewState = { x: number; y: number; zoom: number };
type SelectionContextMenu = { visible: boolean; x: number; y: number };

type ProjectExportParams = {
  nodes: GraphNode[];
  connections: GraphConnection[];
  history: HistoryItem[];
  chatSessions: ChatSession[];
  characterLibrary: CharacterLibraryItem[];
  projectName: string;
  view: ViewState | null;
  selectedNodeIds: Set<string>;
  selectedNodeId: string | null;
  setSelectionContextMenu: (value: SelectionContextMenu) => void;
};

export const useProjectExport = ({
  nodes,
  connections,
  history,
  chatSessions,
  characterLibrary,
  projectName,
  view,
  selectedNodeIds,
  selectedNodeId,
  setSelectionContextMenu,
}: ProjectExportParams) => {
  const getCSTTimestamp = () => {
    const now = new Date();
    const cstTime = new Date(now.getTime() + 8 * 60 * 60 * 1000);
    return cstTime.toISOString();
  };

  const getCSTFilenameTimestamp = () => {
    const now = new Date();
    const cstTime = new Date(now.getTime() + 8 * 60 * 60 * 1000);
    const year = cstTime.getUTCFullYear();
    const month = String(cstTime.getUTCMonth() + 1).padStart(2, '0');
    const day = String(cstTime.getUTCDate()).padStart(2, '0');
    const hours = String(cstTime.getUTCHours()).padStart(2, '0');
    const minutes = String(cstTime.getUTCMinutes()).padStart(2, '0');
    const seconds = String(cstTime.getUTCSeconds()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}-${minutes}-${seconds}`;
  };

  const downloadFromUrl = (url: string, fileName: string) => {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  const replacer = (_key: string, value: unknown) => (value === undefined ? null : value);

  const convertBlobUrlsToDataUrls = async (obj: unknown): Promise<unknown> => {
    if (obj === null || obj === undefined) return obj;
    if (typeof obj === 'string' && obj.startsWith('blob:')) {
      try {
        const blob = await getBlobFromUrl(obj);
        return await blobToDataURL(blob);
      } catch {
        return obj;
      }
    }
    if (Array.isArray(obj)) {
      return await Promise.all(obj.map((item) => convertBlobUrlsToDataUrls(item)));
    }
    if (typeof obj === 'object') {
      const converted: Record<string, unknown> = {};
      for (const key in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, key)) {
          converted[key] = await convertBlobUrlsToDataUrls((obj as Record<string, unknown>)[key]);
        }
      }
      return converted;
    }
    return obj;
  };

  const buildProjectPayload = async () => {
    const nodesToSave = JSON.parse(JSON.stringify(nodes, replacer));
    const characterLibraryToSave = JSON.parse(JSON.stringify(characterLibrary, replacer));
    const nodesWithDataUrls = await convertBlobUrlsToDataUrls(nodesToSave);
    const characterLibraryWithDataUrls = await convertBlobUrlsToDataUrls(characterLibraryToSave);
    return {
      version: '2.5.7',
      type: 'project',
      projectName,
      nodes: Array.isArray(nodesWithDataUrls) ? nodesWithDataUrls : [],
      connections,
      view,
      history,
      chatSessions,
      characterLibrary: Array.isArray(characterLibraryWithDataUrls)
        ? characterLibraryWithDataUrls
        : [],
      timestamp: getCSTTimestamp(),
    };
  };

  const buildWorkflowPayload = async () => {
    const selectedIds =
      selectedNodeIds.size > 0
        ? selectedNodeIds
        : selectedNodeId
          ? new Set([selectedNodeId])
          : new Set();
    const selectedNodes = nodes.filter((n) => selectedIds.has(n.id));
    const selectedConnections = connections.filter(
      (conn) => selectedIds.has(conn.from) && selectedIds.has(conn.to),
    );
    const nodesToSave = JSON.parse(JSON.stringify(selectedNodes, replacer));
    const nodesWithDataUrls = await convertBlobUrlsToDataUrls(nodesToSave);
    return {
      version: '2.8',
      type: 'workflow',
      workflowName: projectName || 'workflow',
      nodes: Array.isArray(nodesWithDataUrls) ? nodesWithDataUrls : [],
      connections: selectedConnections,
      timestamp: getCSTTimestamp(),
    };
  };

  const handleSaveProject = async () => {
    try {
      const timestamp = getCSTFilenameTimestamp();
      const backendResult = await exportProjectViaBackend(await buildProjectPayload());
      if (!backendResult?.url) {
        throw new Error(backendResult?.message || '后端未返回导出文件');
      }
      downloadFromUrl(
        backendResult.url,
        backendResult.fileName || `${projectName || '未命名项目'}_${timestamp}.json`,
      );
      alert('项目保存成功！');
    } catch (error) {
      console.error('保存项目失败:', error);
      alert('保存失败: ' + ((error as Error)?.message || '未知错误'));
    }
  };

  const handleSaveSelectedWorkflow = async () => {
    try {
      setSelectionContextMenu({ visible: false, x: 0, y: 0 });

      const selectedIds =
        selectedNodeIds.size > 0
          ? selectedNodeIds
          : selectedNodeId
            ? new Set([selectedNodeId])
            : new Set();
      if (selectedIds.size === 0) {
        alert('请先选择要保存的节点');
        return;
      }

      const timestamp = getCSTFilenameTimestamp();
      const backendResult = await exportProjectViaBackend(await buildWorkflowPayload());
      if (!backendResult?.url) {
        throw new Error(backendResult?.message || '后端未返回工作流导出文件');
      }
      downloadFromUrl(backendResult.url, backendResult.fileName || `工作流_${timestamp}.json`);
      alert('工作流保存成功！');
    } catch (error) {
      console.error('保存工作流失败:', error);
      alert('保存失败: ' + ((error as Error)?.message || '未知错误'));
    }
  };

  return {
    handleSaveProject,
    handleSaveSelectedWorkflow,
  };
};
