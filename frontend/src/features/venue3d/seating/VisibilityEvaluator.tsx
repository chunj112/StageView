import { useEffect, type RefObject } from 'react';
import { Raycaster, Vector3, type Group } from 'three';
import type { Seat } from '../../../types/venue';
import {
  useSeatSelectionStore,
  type Visibility,
} from '../../../stores/useSeatSelectionStore';
import { stageTarget } from '../camera/seatedPose';
import { seatById } from './demoInventory';

export function evaluateVisibility(arena: Group, seat: Seat): Visibility {
  const eye = new Vector3(...seat.eyePosition);
  const ray = new Raycaster();
  const points = [-4, 0, 4].map((offset) =>
    stageTarget.clone().add(new Vector3(offset, 0, 0)),
  );
  let clear = 0;
  for (const point of points) {
    const direction = point.sub(eye);
    ray.set(eye, direction.clone().normalize());
    ray.near = 0.035;
    ray.far = direction.length() - 0.04;
    if (!ray.intersectObject(arena, true).length) clear++;
  }
  return clear === points.length
    ? 'Clear'
    : clear > 0
      ? 'Partial obstruction'
      : 'Obstructed';
}

export function VisibilityEvaluator({
  arena,
}: {
  arena: RefObject<Group | null>;
}) {
  const focusedId = useSeatSelectionStore((state) => state.focusedId);
  useEffect(() => {
    if (!focusedId) return;
    const seat = seatById.get(focusedId);
    useSeatSelectionStore.getState().setVisibility({
      id: focusedId,
      result:
        arena.current && seat
          ? evaluateVisibility(arena.current, seat)
          : 'Unknown',
    });
  }, [arena, focusedId]);
  return null;
}
