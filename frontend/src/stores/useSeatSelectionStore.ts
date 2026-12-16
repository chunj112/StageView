import { create } from 'zustand';
import {
  demoInventory,
  seatById,
} from '../features/venue3d/seating/demoInventory';

export const seatLimit = 6;
export type Visibility =
  'Clear' | 'Partial obstruction' | 'Obstructed' | 'Unknown';

interface SelectionState {
  focusedId: string | null;
  hover: { id: string; x: number; y: number } | null;
  order: string[];
  notice: string;
  visibility: { id: string; result: Visibility; blockers?: (string | null)[] } | null;
  focus: (id: string) => void;
  setHover: (hover: SelectionState['hover']) => void;
  setVisibility: (visibility: SelectionState['visibility']) => void;
  add: (id: string, available?: boolean) => void;
  remove: (id: string) => void;
  clear: () => void;
}

export const useSeatSelectionStore = create<SelectionState>((set) => ({
  focusedId: null,
  hover: null,
  order: [],
  notice: '',
  visibility: null,
  focus: (id) => {
    if (seatById.has(id)) set({ focusedId: id, hover: null, notice: '' });
  },
  setHover: (hover) => set({ hover }),
  setVisibility: (visibility) => set({ visibility }),
  add: (id, available) =>
    set(({ order }) => {
      if (
        !seatById.has(id) ||
        !(available ?? demoInventory.get(id)?.status === 'AVAILABLE')
      )
        return { notice: 'This seat is unavailable for the demo order.' };
      if (order.includes(id)) return { notice: '' };
      if (order.length >= seatLimit)
        return { notice: 'The demo order is limited to 6 seats.' };
      return { order: [...order, id], notice: '' };
    }),
  remove: (id) =>
    set(({ order }) => ({
      order: order.filter((seatId) => seatId !== id),
      notice: '',
    })),
  clear: () => set({ order: [], notice: '' }),
}));
