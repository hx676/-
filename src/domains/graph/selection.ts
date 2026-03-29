import { useCallback, useMemo } from 'react';
import { useNodesStore } from '../../stores/nodesStore';

type SelectionValue = string | string[] | Set<string> | null | undefined;

const normalizeSelectionIds = (value: SelectionValue): string[] => {
    if (!value) return [];
    if (value instanceof Set) return Array.from(value);
    if (Array.isArray(value)) return value;
    return [value];
};

const uniqueSelectionIds = (value: SelectionValue): string[] => {
    const list = normalizeSelectionIds(value);
    return Array.from(new Set(list));
};

export const useGraphSelection = () => {
    const selectedIds = useNodesStore((s) => s.selectedIds);
    const activeId = useNodesStore((s) => s.activeId);
    const setSelection = useNodesStore((s) => s.setSelection);
    const setSelectedIds = useNodesStore((s) => s.setSelectedIds);
    const setActiveId = useNodesStore((s) => s.setActiveId);

    const setSelectionState = useCallback((ids: SelectionValue, nextActiveId: string | null = null) => {
        setSelection(uniqueSelectionIds(ids), nextActiveId);
    }, [setSelection]);

    const addSelection = useCallback((ids: SelectionValue, nextActiveId?: string | null) => {
        const incoming = uniqueSelectionIds(ids);
        setSelectedIds((prev) => {
            const next = new Set(prev);
            incoming.forEach((id) => next.add(id));
            return next;
        });
        if (typeof nextActiveId !== 'undefined') {
            setActiveId(nextActiveId);
        }
    }, [setActiveId, setSelectedIds]);

    const clearSelection = useCallback(() => {
        setSelection([], null);
    }, [setSelection]);

    const selectionSet = useMemo(() => new Set(selectedIds), [selectedIds]);

    return {
        selectedIds,
        activeId,
        selectionSet,
        setSelection: setSelectionState,
        addSelection,
        clearSelection,
        setSelectedIds,
        setActiveId,
    };
};
