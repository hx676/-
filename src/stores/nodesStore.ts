import { create } from 'zustand';
import type { GraphConnection, GraphNode } from '../domains/types/graphTypes';

type Updater<T> = T | ((prev: T) => T);

type NodesState = {
    nodes: GraphNode[];
    connections: GraphConnection[];
    selectedIds: string[];
    activeId: string | null;
    setNodes: (updater: Updater<GraphNode[]>) => void;
    setConnections: (updater: Updater<GraphConnection[]>) => void;
    setSelection: (ids: string[] | Set<string> | string | null | undefined, activeId?: string | null) => void;
    setSelectedIds: (updater: Updater<string[] | Set<string>>) => void;
    setActiveId: (updater: Updater<string | null>) => void;
};

const normalizeSelectedIds = (value: string[] | Set<string> | string | null | undefined) => {
    if (!value) return [];
    let list = [];
    if (value instanceof Set) list = Array.from(value);
    else if (Array.isArray(value)) list = value;
    else list = [value];
    return Array.from(new Set(list));
};

export const useNodesStore = create<NodesState>((set) => ({
    nodes: [],
    connections: [],
    selectedIds: [],
    activeId: null,
    setNodes: (updater) =>
        set((state) => ({
            nodes: typeof updater === 'function' ? updater(state.nodes) : updater,
        })),
    setConnections: (updater) =>
        set((state) => ({
            connections: typeof updater === 'function' ? updater(state.connections) : updater,
        })),
    setSelection: (ids, activeId = null) =>
        set(() => ({
            selectedIds: normalizeSelectedIds(ids),
            activeId,
        })),
    setSelectedIds: (updater) =>
        set((state) => ({
            selectedIds: normalizeSelectedIds(
                typeof updater === 'function' ? updater(new Set(state.selectedIds)) : updater
            ),
        })),
    setActiveId: (updater) =>
        set((state) => ({
            activeId: typeof updater === 'function' ? updater(state.activeId) : updater,
        })),
}));
