import { Box3, PerspectiveCamera, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { overviewCamera } from './cameraConfig';
import { frameArena } from './frameArena';

it.each([0.76, 1, 1.7, 2.3])(
  'frames model bounds in overview and top view at aspect ratio %s',
  (aspect) => {
    const bounds = new Box3(
      new Vector3(-31, -1.35, -41),
      new Vector3(31, 17.75, 41),
    );
    for (const direction of [
      overviewCamera.direction,
      overviewCamera.topDirection,
    ]) {
      const { position, target } = frameArena(bounds, aspect, direction);
      const camera = new PerspectiveCamera(
        overviewCamera.fov,
        aspect,
        overviewCamera.near,
        overviewCamera.far,
      );
      camera.position.copy(position);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      expect(target.y).toBe(0);
      expect(position.distanceTo(target)).toBeLessThan(
        overviewCamera.maxDistance,
      );
      for (const x of [bounds.min.x, bounds.max.x]) {
        for (const y of [bounds.min.y, bounds.max.y]) {
          for (const z of [bounds.min.z, bounds.max.z]) {
            const projected = new Vector3(x, y, z).project(camera);
            expect(Math.abs(projected.x)).toBeLessThanOrEqual(
              overviewCamera.fill + 1e-8,
            );
            expect(Math.abs(projected.y)).toBeLessThanOrEqual(
              overviewCamera.fill + 1e-8,
            );
          }
        }
      }
    }
  },
);
