import { useEffect, type RefObject } from 'react';
import { Raycaster, Vector3, type Group, type InstancedMesh } from 'three';
import type { Position3, Seat } from '../../../types/venue';
import {
  useSeatSelectionStore,
  type Visibility,
} from '../../../stores/useSeatSelectionStore';
import { stageTarget } from '../camera/seatedPose';
import { seatById } from './demoInventory';
import { seatIdAt } from './SeatPicker';
import { renderedSeatsName } from './ApprovedSeats';

export function evaluateVisibility(arena: Group, seat: Seat, targets?: Position3[], chairOccluders?: InstancedMesh[]) {
  const eye = new Vector3(...seat.eyePosition);
  const ray = new Raycaster();
  const points = targets?.map(point => new Vector3(...point)) ?? [-4, 0, 4].map((offset) =>
    stageTarget.clone().add(new Vector3(offset, 0, 0)),
  );
  arena.updateMatrixWorld(true);
  const objects = chairOccluders
    ? [...arena.children.filter(child => child.name !== renderedSeatsName), ...chairOccluders]
    : arena.children;
  const blockers = points.map((point) => {
    const direction = point.sub(eye);
    ray.set(eye, direction.clone().normalize());
    ray.near = targets ? 0 : .035;
    ray.far = direction.length() - (targets ? .025 : .04);
    const hit = ray.intersectObjects(objects, true)[0];
    return hit ? seatIdAt(hit) ?? hit.object.name : null;
  });
  const clear = blockers.filter(blocker => blocker === null).length;
  const result: Visibility = clear === points.length
    ? 'Clear'
    : clear > 0
      ? 'Partial obstruction'
      : 'Obstructed';
  return { result, blockers };
}

export function VisibilityEvaluator({
  arena,
  targets,
  collision,
  ready = true,
}: {
  arena: RefObject<Group | null>;
  targets?: Position3[];
  collision?: RefObject<InstancedMesh[] | null>;
  ready?: boolean;
}) {
  const focusedId = useSeatSelectionStore((state) => state.focusedId);
  useEffect(() => {
    if (!focusedId) return;
    const seat = seatById.get(focusedId);
    const chairOccluders = collision?.current ?? undefined;
    const result = ready && arena.current && seat && (!targets || chairOccluders)
      ? evaluateVisibility(arena.current, seat, targets, chairOccluders)
      : { result: 'Unknown' as const };
    useSeatSelectionStore.getState().setVisibility({ id: focusedId, ...result });
  }, [arena, focusedId, ready, targets, collision]);
  return null;
}
