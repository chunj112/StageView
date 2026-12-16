import { create } from 'zustand';
import { seatById, sectionById } from '../seating/demoInventory';

export type MapMode =
  { mode: 'OVERVIEW' } | { mode: 'SECTION'; sectionId: string; blockId?: string };
export type ViewMode = MapMode | { mode: 'SEAT_VIEW'; seatId: string };
export type CameraCommand =
  | { kind: 'map'; view: MapMode; top?: boolean }
  | { kind: 'seat'; seatId: string }
  | { kind: 'back' }
  | { kind: 'aim' }
  | { kind: 'zoom'; ratio: number };

interface CameraState {
  view: ViewMode;
  map: MapMode;
  moving: boolean;
  request: CameraCommand | null;
  overview: (top?: boolean) => void;
  section: (sectionId: string, blockId?: string) => void;
  preview: (seatId: string) => void;
  back: () => void;
  aim: () => void;
  zoom: (ratio: number) => void;
  commit: (view: ViewMode, moving: boolean) => void;
}

export const useCameraState = create<CameraState>((set) => ({
  view: { mode: 'OVERVIEW' },
  map: { mode: 'OVERVIEW' },
  moving: false,
  request: null,
  overview: (top = false) =>
    set({ request: { kind: 'map', view: { mode: 'OVERVIEW' }, top } }),
  section: (sectionId, blockId) => {
    if (sectionById.has(sectionId))
      set({ request: { kind: 'map', view: { mode: 'SECTION', sectionId, blockId } } });
  },
  preview: (seatId) => {
    if (seatById.has(seatId)) set({ request: { kind: 'seat', seatId } });
  },
  back: () => set({ request: { kind: 'back' } }),
  aim: () => set({ request: { kind: 'aim' } }),
  zoom: (ratio) => set({ request: { kind: 'zoom', ratio } }),
  commit: (view, moving) => set(state => ({ view, moving, map: view.mode === 'SEAT_VIEW' ? state.map : view })),
}));
