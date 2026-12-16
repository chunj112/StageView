import { MathUtils, Vector3 } from 'three';
import { venueConfig } from '../../../config/venueConfig';
import type { Seat } from '../../../types/venue';

const { stage } = venueConfig;
export const stageTarget = new Vector3(
  0,
  stage.elevation + 1.4,
  stage.centerZ + stage.depth / 4,
);
export const seatedFov = 65;
export const pitchLimit = MathUtils.degToRad(80);

export function stageLookAngles(eye: Vector3) {
  const direction = stageTarget.clone().sub(eye);
  return {
    yaw: Math.atan2(direction.x, -direction.z),
    pitch: Math.atan2(direction.y, Math.hypot(direction.x, direction.z)),
  };
}

export function lookDirection(yaw: number, pitch: number) {
  const horizontal = Math.cos(pitch);
  return new Vector3(
    Math.sin(yaw) * horizontal,
    Math.sin(pitch),
    -Math.cos(yaw) * horizontal,
  );
}

export function stageDistance(seat: Seat) {
  return stageTarget.distanceTo(new Vector3(...seat.eyePosition));
}
