import { create } from 'zustand';

export interface RendererStats {
  fps: number;
  calls: number;
  triangles: number;
}

interface PreviewState {
  showGrid: boolean;
  showDebug: boolean;
  stats: RendererStats | null;
  toggleGrid: () => void;
  toggleDebug: () => void;
  updateStats: (stats: RendererStats) => void;
}

export const usePreviewStore = create<PreviewState>((set) => ({
  showGrid: false,
  showDebug: false,
  stats: null,
  toggleGrid: () => set((state) => ({ showGrid: !state.showGrid })),
  toggleDebug: () =>
    set((state) => ({ showDebug: !state.showDebug, stats: null })),
  updateStats: (stats) => set({ stats }),
}));
