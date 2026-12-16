import { useThree } from '@react-three/fiber';
import { useEffect, type RefObject } from 'react';
import { Raycaster, Vector2, type Group } from 'three';
import { useSeatSelectionStore } from '../../../stores/useSeatSelectionStore';
import { useCameraState } from '../camera/cameraStateMachine';
import { getSeatIdForInstance } from './venueLayout';

const clickSlop = 6;
const hoverInterval = 54;
const seatMeshes = new Set(['Seat upholstery', 'Seat frames']);

export function SeatPicker({ arena }: { arena: RefObject<Group | null> }) {
  const canvas = useThree((state) => state.gl.domElement);
  const camera = useThree((state) => state.camera);

  useEffect(() => {
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    const ray = new Raycaster();
    const coordinates = new Vector2();
    const down = new Map<number, { x: number; y: number; moved: boolean }>();
    const state = useSeatSelectionStore.getState;
    let hoverTime = -Infinity;
    const canPick = () => {
      const { view, moving } = useCameraState.getState();
      return view.mode !== 'SEAT_VIEW' && !moving;
    };
    function clearHover() {
      if (state().hover) state().setHover(null);
      canvas.style.cursor = '';
    }
    function pick(x: number, y: number) {
      const rect = canvas.getBoundingClientRect();
      if (
        !arena.current ||
        x < rect.left ||
        x >= rect.right ||
        y < rect.top ||
        y >= rect.bottom
      )
        return;
      coordinates.set(
        ((x - rect.left) / rect.width) * 2 - 1,
        1 - ((y - rect.top) / rect.height) * 2,
      );
      ray.setFromCamera(coordinates, camera);
      const front = ray.intersectObject(arena.current, true)[0];
      if (front?.instanceId !== undefined && seatMeshes.has(front.object.name))
        return getSeatIdForInstance(front.instanceId);
    }
    canvas.addEventListener(
      'pointerdown',
      (event) => {
        if (!canPick() || event.button !== 0) return;
        clearHover();
        down.set(event.pointerId, {
          x: event.clientX,
          y: event.clientY,
          moved: down.size > 0,
        });
        if (down.size > 1)
          for (const start of down.values()) start.moved = true;
      },
      options,
    );
    window.addEventListener(
      'pointermove',
      (event) => {
        const start = down.get(event.pointerId);
        if (
          start &&
          Math.hypot(event.clientX - start.x, event.clientY - start.y) >
            clickSlop
        )
          start.moved = true;
      },
      options,
    );
    canvas.addEventListener(
      'pointermove',
      (event) => {
        if (
          event.pointerType !== 'mouse' ||
          event.buttons ||
          !canPick() ||
          event.timeStamp - hoverTime < hoverInterval
        )
          return;
        hoverTime = event.timeStamp;
        const id = pick(event.clientX, event.clientY);
        if (!id) {
          clearHover();
          return;
        }
        const rect = canvas.getBoundingClientRect();
        state().setHover({
          id,
          x: event.clientX - rect.left,
          y: event.clientY - rect.top,
        });
        canvas.style.cursor = 'pointer';
      },
      options,
    );
    canvas.addEventListener('pointerleave', clearHover, options);
    window.addEventListener(
      'pointerup',
      (event) => {
        const start = down.get(event.pointerId);
        down.delete(event.pointerId);
        if (
          !start ||
          start.moved ||
          !canPick() ||
          Math.hypot(event.clientX - start.x, event.clientY - start.y) >
            clickSlop
        )
          return;
        const id = pick(event.clientX, event.clientY);
        if (id) state().focus(id);
      },
      options,
    );
    window.addEventListener(
      'pointercancel',
      (event) => {
        down.delete(event.pointerId);
      },
      options,
    );
    window.addEventListener(
      'blur',
      () => {
        down.clear();
        clearHover();
      },
      options,
    );
    const unsubscribe = useCameraState.subscribe((next, previous) => {
      if (next.moving && !previous.moving) {
        down.clear();
        clearHover();
      }
    });
    return () => {
      listeners.abort();
      unsubscribe();
      clearHover();
    };
  }, [arena, camera, canvas]);

  return null;
}
