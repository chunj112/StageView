import { venueConfig } from '../../../config/venueConfig';
import type { Position3 } from '../../../types/venue';
import { beam, Parts, roundedRectangle, type Part } from './primitives';

const { venue } = venueConfig;
const { wall } = venue;
const width = venue.width - wall.inset * 2;
const length = venue.length - wall.inset * 2;
const radius = venue.cornerRadius - wall.inset;
const back = -length / 2;

const walls: Part[] = [];
const coping: Part[] = [];
const ribs: Part[] = [];
const exitFrames: Part[] = [];
const exitLights: Part[] = [];
const steel: Part[] = [];

function wallHeight(z: number) {
  const blend = Math.max(0, 1 - (z - back) / wall.flankLength);
  return (
    wall.cutawayHeight + (wall.stageHeight - wall.cutawayHeight) * blend ** 2
  );
}

function buildSpan(a: Position3, b: Position3, bottom = 0) {
  const height = wallHeight((a[2] + b[2]) / 2);
  const dx = b[0] - a[0];
  const dz = b[2] - a[2];
  const span = Math.hypot(dx, dz);
  if (span < 0.001) return;
  const position: Position3 = [
    (a[0] + b[0]) / 2,
    (height + bottom) / 2,
    (a[2] + b[2]) / 2,
  ];
  const rotation: Position3 = [0, Math.atan2(-dz, dx), 0];
  walls.push({
    position,
    rotation,
    size: [span + 0.01, height - bottom, wall.thickness],
  });
  coping.push({
    position: [position[0], height, position[2]],
    rotation,
    size: [span + 0.02, 0.16, wall.thickness + 0.17],
  });
}

const perimeter = roundedRectangle(width, length, radius).getPoints(
  wall.cornerSegments,
);
for (let index = 1; index < perimeter.length; index++) {
  const a = perimeter[index - 1];
  const b = perimeter[index];
  if (Math.abs(a.y - back) < 0.001 && Math.abs(b.y - back) < 0.001) {
    const doorEdges = [-wall.doorOffset, wall.doorOffset].flatMap((x) => [
      x - wall.doorWidth / 2,
      x + wall.doorWidth / 2,
    ]);
    const boundaries = [a.x, ...doorEdges, b.x];
    boundaries.slice(1).forEach((x, segment) => {
      buildSpan(
        [boundaries[segment], 0, back],
        [x, 0, back],
        segment % 2 === 1 ? wall.doorHeight : 0,
      );
    });
    continue;
  }
  const subdivisions = Math.ceil(a.distanceTo(b) / wall.ribSpacing);
  for (let segment = 0; segment < subdivisions; segment++) {
    const from = a.clone().lerp(b, segment / subdivisions);
    const to = a.clone().lerp(b, (segment + 1) / subdivisions);
    buildSpan([from.x, 0, from.y], [to.x, 0, to.y]);
  }
}

for (const side of [-1, 1]) {
  const x = side * wall.doorOffset;
  for (const jamb of [x - wall.doorWidth / 2, x + wall.doorWidth / 2]) {
    exitFrames.push({
      position: [jamb, wall.doorHeight / 2, back + 0.22],
      size: [0.19, wall.doorHeight, 0.35],
    });
  }
  exitFrames.push({
    position: [x, wall.doorHeight, back + 0.24],
    size: [wall.doorWidth + 0.2, 0.22, 0.39],
  });
  exitLights.push({
    position: [x, wall.doorHeight + 0.34, back + 0.32],
    size: [0.85, 0.23, 0.12],
  });
  for (let index = 0; index < 5; index++) {
    const z = back + radius + 1 + index * wall.ribSpacing;
    const y = wallHeight(z);
    ribs.push({
      position: [side * (width / 2 - 0.29), y / 2, z],
      size: [0.73, y, 0.48],
    });
  }
}

const columnX = width / 2 - radius;
const beamY = venue.height - 0.4;
for (const x of [-columnX, columnX]) {
  ribs.push({
    position: [x, beamY / 2, back + 0.34],
    size: [0.64, beamY, 0.6],
  });
}
steel.push(
  beam([-columnX, beamY, back + 0.34], [columnX, beamY, back + 0.34], 0.14),
  beam(
    [-columnX, beamY - 1.56, back + 0.34],
    [columnX, beamY - 1.56, back + 0.34],
    0.12,
  ),
);
for (let x = -columnX; x < columnX; x += wall.roofBeamSpan) {
  steel.push(
    beam(
      [x, beamY - 1.56, back + 0.34],
      [Math.min(x + wall.roofBeamSpan, columnX), beamY, back + 0.34],
      0.095,
    ),
  );
}

export function ArenaWalls() {
  return (
    <>
      <Parts parts={walls} color="#60616a" surface="concrete" receiveShadow />
      <Parts parts={coping} color="#98a1a9" />
      <Parts parts={ribs} color="#626b77" surface="concrete" />
      <Parts parts={steel} color="#9ba7bb" round metalness={0.45} />
      <Parts parts={exitFrames} color="#8c929c" />
      <Parts parts={exitLights} color="#54eccd" emissive />
    </>
  );
}
