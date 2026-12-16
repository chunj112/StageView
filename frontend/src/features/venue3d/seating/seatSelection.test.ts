import { beforeEach, describe, expect, it } from 'vitest';
import { useSeatSelectionStore } from '../../../stores/useSeatSelectionStore';
import { useCameraState } from '../camera/cameraStateMachine';
import { demoInventory } from './demoInventory';

const available = Array.from(demoInventory)
  .filter(([, ticket]) => ticket.status === 'AVAILABLE')
  .map(([id]) => id);

beforeEach(() => {
  useSeatSelectionStore.setState({
    focusedId: null,
    order: [],
    notice: '',
    hover: null,
  });
  useCameraState.setState({
    view: { mode: 'OVERVIEW' },
    moving: false,
    request: null,
  });
});

describe('demo seat selection', () => {
  it('keeps seat focus and preview independent of the order and inventory', () => {
    const id = available[0];
    useSeatSelectionStore.getState().focus(id);
    useCameraState.getState().preview(id);
    expect(useSeatSelectionStore.getState().focusedId).toBe(id);
    expect(useSeatSelectionStore.getState().order).toEqual([]);
    expect(demoInventory.get(id)?.status).toBe('AVAILABLE');
    expect(useCameraState.getState().request).toEqual({
      kind: 'seat',
      seatId: id,
    });
  });

  it('previews held, sold and blocked seats and rejects all three for the order', () => {
    for (const status of ['HELD', 'SOLD', 'BLOCKED']) {
      const [id] = Array.from(demoInventory).find(
        ([, ticket]) => ticket.status === status,
      )!;
      useSeatSelectionStore.getState().focus(id);
      useCameraState.getState().preview(id);
      useSeatSelectionStore.getState().add(id);
      expect(useSeatSelectionStore.getState().focusedId).toBe(id);
      expect(useCameraState.getState().request).toEqual({
        kind: 'seat',
        seatId: id,
      });
      expect(useSeatSelectionStore.getState().order).toHaveLength(0);
    }
  });

  it('caps unique seats at six and supports removal and clearing', () => {
    for (const id of [available[0], ...available.slice(0, 7)])
      useSeatSelectionStore.getState().add(id);
    expect(useSeatSelectionStore.getState().order).toEqual(
      available.slice(0, 6),
    );
    expect(useSeatSelectionStore.getState().notice).toMatch(/6 seats/);
    useSeatSelectionStore.getState().remove(available[2]);
    useSeatSelectionStore.getState().add(available[6]);
    expect(useSeatSelectionStore.getState().order).toHaveLength(6);
    expect(useSeatSelectionStore.getState().order).toContain(available[6]);
    useSeatSelectionStore.getState().clear();
    expect(useSeatSelectionStore.getState().order).toHaveLength(0);
  });
});
