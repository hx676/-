import { create } from 'zustand';

export type CanvasView = {
    x: number;
    y: number;
    zoom: number;
};

type Updater<T> = T | ((prev: T) => T);

type CanvasState = {
    view: CanvasView;
    setView: (updater: Updater<CanvasView>) => void;
};

export const useCanvasStore = create<CanvasState>((set) => ({
    view: { x: 0, y: 0, zoom: 1 },
    setView: (updater) =>
        set((state) => ({
            view: typeof updater === 'function' ? updater(state.view) : updater,
        })),
}));
