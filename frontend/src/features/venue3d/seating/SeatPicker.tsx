import { useThree } from '@react-three/fiber';
import { useEffect, type RefObject } from 'react';
import { Raycaster, Vector2, Vector3, type Group, type Intersection } from 'three';
import { useSeatSelectionStore } from '../../../stores/useSeatSelectionStore';
import { useCameraState } from '../camera/cameraStateMachine';
import { getSeatIdForInstance } from './venueLayout';
import { seatById } from './demoInventory';
import type { BlockTarget, SectionHit } from './SectionTargets';

const clickSlop = 6;
const hoverInterval = 54;
const seatMeshes = new Set(['Seat upholstery', 'Seat frames']);

export function seatIdAt(hit?: Intersection) {
  if (hit?.instanceId === undefined) return undefined;
  const ids = hit.object.userData.seatIds as readonly string[] | undefined;
  return ids?.[hit.instanceId] ??
    (seatMeshes.has(hit.object.name) ? getSeatIdForInstance(hit.instanceId) : undefined);
}

export function SeatPicker({ arena, booking, blocks, matching, onSectionHover, onSection, onSeat }: {
  arena: RefObject<Group | null>;
  booking?: boolean;
  blocks: BlockTarget[];
  matching?: ReadonlySet<string>;
  onSectionHover: (hover: SectionHit | null) => void;
  onSection?: (sectionId: string, blockId: string) => void;
  onSeat?: (id: string) => void;
}) {
  const canvas = useThree((state) => state.gl.domElement);
  const camera = useThree((state) => state.camera);

  useEffect(() => {
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    const ray = new Raycaster();
    const coordinates = new Vector2();
    const point = new Vector3();
    const down = new Map<number, { x: number; y: number; moved: boolean }>();
    const state = useSeatSelectionStore.getState;
    let hoverTime = -Infinity;
    const canPick = () => {
      const { view, moving } = useCameraState.getState();
      return view.mode !== 'SEAT_VIEW' && !moving;
    };
    function clearHover() {
      if (state().hover) state().setHover(null);
      onSectionHover(null);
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
      const view = useCameraState.getState().view;
      if (booking && view.mode === 'OVERVIEW') {
        let nearest = Infinity;
        let chosen: BlockTarget | undefined;
        for (const block of blocks) {
          const hit = ray.ray.intersectBox(block.box, point);
          if (!hit) continue;
          const distance = hit.distanceToSquared(ray.ray.origin);
          if (distance < nearest) {
            nearest = distance;
            chosen = block;
          }
        }
        return chosen && { block: chosen, x: x - rect.left, y: y - rect.top };
      }
      const front = ray.intersectObject(arena.current, true)[0];
      const id = seatIdAt(front);
      if (!id || (matching && !matching.has(id))) return;
      if (booking && view.mode === 'SECTION') {
        const seat = seatById.get(id);
        if (seat?.sectionId !== view.sectionId || (view.blockId && seat?.blockId !== view.blockId))
          return;
      }
      return { id, x: x - rect.left, y: y - rect.top };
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
        const hit = pick(event.clientX, event.clientY);
        if (!hit) {
          clearHover();
          return;
        }
        if (hit.block) onSectionHover({ id: hit.block.id, sectionId: hit.block.sectionId, x: hit.x, y: hit.y });
        else if (hit.id) state().setHover({ id: hit.id, x: hit.x, y: hit.y });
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
        const hit = pick(event.clientX, event.clientY);
        if (hit?.block) onSection?.(hit.block.sectionId, hit.block.id);
        else if (hit?.id) {
          state().focus(hit.id);
          onSeat?.(hit.id);
        }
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
  }, [arena, camera, canvas, booking, blocks, matching, onSectionHover, onSection, onSeat]);

  return null;
}
