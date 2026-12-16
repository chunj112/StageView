import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { seatsByInstance } from '../seating/venueLayout';
import { lookDirection, stageLookAngles, stageTarget } from './seatedPose';

it('reproduces the world-space view toward the stage from every seat', () => {
  for (const seat of seatsByInstance) {
    const eye = new Vector3(...seat.eyePosition);
    const { yaw, pitch } = stageLookAngles(eye);
    const direction = lookDirection(yaw, pitch);
    expect(direction.dot(stageTarget.clone().sub(eye).normalize())).toBeCloseTo(
      1,
    );
    expect(
      lookDirection(yaw + 2 * Math.PI, pitch).distanceTo(direction),
    ).toBeLessThan(1e-12);
    expect(eye.y).toBeCloseTo(seat.position[1] + 1.2);
  }
});
