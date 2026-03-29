import type { RefObject } from 'react';
import { importProjectViaBackend } from '../api/projects';
import { normalizeGraphConnections, normalizeGraphNodes } from '../domains/graph/graphAdapter';
import type { GraphConnection, GraphNode } from '../domains/types/graphTypes';
import type { HistoryItem } from '../domains/types/historyTypes';
import type { ChatSession } from '../stores/chatStore';
import type { CharacterLibraryItem } from '../stores/characterStore';

type Updater<T> = T | ((prev: T) => T);

type ViewState = { x: number; y: number; zoom: number };
type ProgressState = { visible: boolean; progress: number; status: string; type?: string };
type TempProjectState = {
  nodes: GraphNode[];
  history: HistoryItem[];
  connections: GraphConnection[];
  chatSessions: ChatSession[];
  characterLibrary: CharacterLibraryItem[];
  projectName: string;
  view: ViewState | null;
};

type ProjectImportParams = {
  canvasRef: RefObject<HTMLElement>;
  screenToWorld: (x: number, y: number) => { x: number; y: number };
  setNodes: (updater: Updater<GraphNode[]>) => void;
  setConnections: (updater: Updater<GraphConnection[]>) => void;
  setSelectedNodeIds: (ids: Set<string>) => void;
  setHistory: (updater: Updater<HistoryItem[]>) => void;
  setChatSessions: (updater: Updater<ChatSession[]>) => void;
  setCharacterLibrary: (updater: Updater<CharacterLibraryItem[]>) => void;
  setProjectName: (name: string) => void;
  setView: (view: ViewState) => void;
  setProgressState: (updater: Updater<ProgressState>) => void;
};

export const useProjectImport = ({
  canvasRef,
  screenToWorld,
  setNodes,
  setConnections,
  setSelectedNodeIds,
  setHistory,
  setChatSessions,
  setCharacterLibrary,
  setProjectName,
  setView,
  setProgressState,
}: ProjectImportParams) => {
  const applyImportedProject = async (
    data: {
      type?: string;
      nodes?: GraphNode[];
      connections?: GraphConnection[];
      history?: HistoryItem[];
      chatSessions?: ChatSession[];
      characterLibrary?: CharacterLibraryItem[];
      projectName?: string;
      view?: ViewState;
    },
    mode: 'project' | 'workflow',
  ) => {
    if (mode === 'workflow') {
      const rawNodes = Array.isArray(data.nodes) ? data.nodes : [];
      const rawConnections = Array.isArray(data.connections) ? data.connections : [];
      if (data.type !== 'workflow') {
        alert('这不是一个有效的工作流文件。\n\n请使用"保存当前选取工作流"功能导出的文件。');
        return;
      }
      if (rawNodes.length === 0) {
        alert('工作流文件中没有节点数据');
        return;
      }

      const convertNodeUrls = async (node: GraphNode): Promise<GraphNode> => {
        const stack: Array<Record<string, any>> = [node as Record<string, any>];
        while (stack.length > 0) {
          const current = stack.pop();
          if (!current || typeof current !== 'object') continue;
          for (const key in current) {
            const val = current[key];
            if (
              typeof val === 'string' &&
              (val.startsWith('data:image/') || val.startsWith('data:video/'))
            ) {
              try {
                const res = await fetch(val);
                const blob = await res.blob();
                current[key] = URL.createObjectURL(blob);
              } catch {}
            } else if (typeof val === 'object' && val !== null) {
              stack.push(val as Record<string, any>);
            }
          }
        }
        return node;
      };

      const idMap = new Map<string, string>();
      rawNodes.forEach((node) => {
        idMap.set(node.id, `node-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);
      });

      const canvasElement = canvasRef.current;
      let importX = 100;
      let importY = 100;
      if (canvasElement) {
        const rect = canvasElement.getBoundingClientRect();
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;
        const worldPos = screenToWorld(centerX + rect.left, centerY + rect.top);
        importX = worldPos.x;
        importY = worldPos.y;
      }

      let minX = Infinity;
      let minY = Infinity;
      rawNodes.forEach((node) => {
        if (node.x < minX) minX = node.x;
        if (node.y < minY) minY = node.y;
      });

      const newNodes: GraphNode[] = [];
      for (const node of rawNodes) {
        const convertedNode = await convertNodeUrls({ ...node });
        convertedNode.id = idMap.get(node.id)!;
        convertedNode.x = node.x - minX + importX;
        convertedNode.y = node.y - minY + importY;
        newNodes.push(convertedNode);
      }

      const newConnections = rawConnections
        .map((conn) => ({ ...conn, from: idMap.get(conn.from), to: idMap.get(conn.to) }))
        .filter((conn) => conn.from && conn.to) as GraphConnection[];

      setNodes((prev: GraphNode[]) => [...prev, ...newNodes]);
      setConnections((prev: GraphConnection[]) => [...prev, ...newConnections]);
      setSelectedNodeIds(new Set(newNodes.map((n) => n.id)));
      alert(
        `工作流导入成功！\n\n导入了 ${newNodes.length} 个节点和 ${newConnections.length} 个连接。`,
      );
      return;
    }

    setProgressState({ visible: true, progress: 100, status: 'FINALIZING...', type: 'import' });
    setTimeout(() => {
      const normalizedNodes = normalizeGraphNodes(data.nodes || []);
      const nodeIds = new Set(normalizedNodes.map((node) => node.id));
      const normalizedConnections = normalizeGraphConnections(data.connections || []).filter(
        (conn) => nodeIds.has(conn.from) && nodeIds.has(conn.to),
      );

      setProjectName(data.projectName || '');
      setView(data.view || { x: 0, y: 0, zoom: 1 });
      setChatSessions(data.chatSessions || []);
      setCharacterLibrary(data.characterLibrary || []);
      setNodes(normalizedNodes);
      setConnections(normalizedConnections);
      setHistory(data.history || []);
      setSelectedNodeIds(new Set());
      setProgressState((prev: ProgressState) => ({ ...prev, visible: false }));
      alert(`加载成功！\n${normalizedNodes.length} 个节点`);
    }, 50);
  };

  // 导入工作流（将工作流节点添加到当前画布）
  const handleImportWorkflow = async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
      const inputTarget = e.target as HTMLInputElement;
      const file = inputTarget.files?.[0];
      if (!file) return;

      try {
        const text = await file.text();
        const backend = await importProjectViaBackend({ content: text, mode: 'workflow' });
        const data = (backend?.project || JSON.parse(text)) as {
          type?: string;
          nodes?: GraphNode[];
          connections?: GraphConnection[];
        };
        await applyImportedProject(data, 'workflow');
      } catch (error) {
        console.error('导入工作流失败:', error);
        alert('导入失败: ' + (error.message || '无效的JSON文件'));
      }
    };
    input.click();
  };

  // 功能5：从JSON文件加载项目（流式读取，支持超大文件，修复多行JSON解析问题，解决内存泄露）
  const handleLoadProject = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
      const inputTarget = e.target as HTMLInputElement;
      const file = inputTarget.files?.[0];
      if (!file) return;

      // 初始化进度
      setProgressState({ visible: true, progress: 0, status: 'INITIALIZING...', type: 'import' });

      const tempState: TempProjectState = {
        nodes: [],
        history: [],
        connections: [],
        chatSessions: [],
        characterLibrary: [],
        projectName: '',
        view: null,
      };

      let currentSection = null;
      let buffer = '';
      let objectBuffer = '';
      let braceCount = 0;
      let inObject = false;
      let bytesRead = 0;
      const totalBytes = file.size;

      // --- 关键辅助函数：原地转换对象中的 Base64 为 Blob URL ---
      const convertItemImmediately = async (item: Record<string, any>) => {
        // 递归遍历对象，找到所有 data:image 开头的字符串并转换
        const stack: Array<Record<string, any>> = [item];
        while (stack.length > 0) {
          const current = stack.pop();
          if (!current || typeof current !== 'object') continue;

          for (const key in current) {
            const val = current[key];
            if (
              typeof val === 'string' &&
              (val.startsWith('data:image/') || val.startsWith('data:video/'))
            ) {
              try {
                const res = await fetch(val);
                const blob = await res.blob();
                current[key] = URL.createObjectURL(blob);
              } catch (err) {
                // 转换失败则保持原样，防止丢失数据
              }
            } else if (typeof val === 'object' && val !== null) {
              stack.push(val as Record<string, any>);
            }
          }
        }
        return item;
      };

      try {
        const text = await file.text();
        const backend = await importProjectViaBackend({ content: text, mode: 'project' });
        const data = (backend?.project || JSON.parse(text)) as {
          nodes?: GraphNode[];
          history?: HistoryItem[];
          connections?: GraphConnection[];
          chatSessions?: ChatSession[];
          characterLibrary?: CharacterLibraryItem[];
          projectName?: string;
          view?: ViewState;
        };
        await applyImportedProject(data, 'project');
      } catch (error) {
        console.error('加载失败:', error);
        setProgressState((prev: ProgressState) => ({ ...prev, visible: false }));
        alert(`加载失败: ${error.message}`);
      }
    };
    input.click();
  };

  return {
    handleImportWorkflow,
    handleLoadProject,
  };
};
