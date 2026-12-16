import { MathUtils, Vector3, type Box3 } from 'three';
import { overviewCamera } from './cameraConfig';
import type { Position3 } from '../../../types/venue';

export function frameArena(bounds: Box3, aspect: number, heading: Position3, centerHeight = false) {
  const target = bounds.getCenter(new Vector3());
  // Orbit around the floor while centering the projected model vertically.
  if (!centerHeight) target.y = 0;
  const direction = new Vector3(...heading).normalize();
  const right = new Vector3(0, 1, 0).cross(direction).normalize();
  const up = direction.clone().cross(right);
  const halfHeight =
    Math.tan(MathUtils.degToRad(overviewCamera.fov / 2)) * overviewCamera.fill;
  const halfWidth = halfHeight * Math.max(0.15, aspect);
  let distance = overviewCamera.minDistance;

  for (const x of [bounds.min.x, bounds.max.x]) {
    for (const y of [bounds.min.y, bounds.max.y]) {
      for (const z of [bounds.min.z, bounds.max.z]) {
        const corner = new Vector3(x, y, z).sub(target);
        const depth = corner.dot(direction);
        distance = Math.max(
          distance,
          depth +
            Math.max(
              Math.abs(corner.dot(right)) / halfWidth,
              Math.abs(corner.dot(up)) / halfHeight,
            ),
        );
      }
    }
  }

  return {
    target,
    position: target.clone().addScaledVector(direction, distance),
  };
}
