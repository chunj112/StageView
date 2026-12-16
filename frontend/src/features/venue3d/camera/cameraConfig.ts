import type { Position3 } from '../../../types/venue';

export type CameraMode = 'OVERVIEW' | 'SECTION' | 'SEAT_VIEW';

export const overviewCamera = {
  mode: 'OVERVIEW' as const satisfies CameraMode,
  direction: [0.72, 0.98, 1.14] as Position3,
  topDirection: [0, 1, 0.016] as Position3,
  fov: 38,
  fill: 0.91,
  near: 0.12,
  far: 650,
  minDistance: 3.7,
  maxDistance: 430,
  minPolarAngle: 0.012,
  maxPolarAngle: Math.PI / 2 - 0.06,
};
