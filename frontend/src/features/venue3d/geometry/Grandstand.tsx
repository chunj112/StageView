import { venueConfig } from '../../../config/venueConfig';
import { sectionLayouts } from '../seating/venueLayout';
import { beam, Parts, type Part } from './primitives';

const { rail, stairsPerTier } = venueConfig.seating;

function buildGrandstand(layout: (typeof sectionLayouts)[number]) {
  const { config, rows, aisles, blocks, length, width } = layout;
  const treads: Part[] = [];
  const risers: Part[] = [];
  const staircases: Part[] = [];
  const edgeLights: Part[] = [];
  const rails: Part[] = [];
  const plates: Part[] = [];

  for (const row of rows) {
    for (const block of blocks) {
      const x = block.start + block.width / 2;
      treads.push({
        position: [x, row.elevation / 2, row.center],
        size: [block.width, row.elevation, config.rowPitch],
      });
      risers.push({
        position: [x, row.elevation - 0.067, row.start + 0.027],
        size: [block.width, 0.134, 0.054],
      });
    }
    const previousY = rows[row.number - 2]?.elevation ?? 0;
    const depth = config.rowPitch / stairsPerTier;
    for (const aisle of aisles) {
      const x = aisle.start + aisle.width / 2;
      for (let step = 0; step < stairsPerTier; step++) {
        const y =
          previousY +
          ((step + 1) / stairsPerTier) * (row.elevation - previousY);
        const z = row.start + step * depth;
        staircases.push({
          position: [x, y / 2, z + depth / 2],
          size: [aisle.width, y, depth],
        });
        edgeLights.push({
          position: [x, y + 0.01, z + 0.045],
          size: [aisle.width - 0.09, 0.02, 0.075],
        });
      }
      const u = aisle.start + 0.13;
      plates.push({
        position: [u, previousY + 0.017, row.start + 0.04],
        size: [0.18, 0.033, 0.15],
      });
      rails.push(
        beam(
          [u, previousY + rail.height * 0.5, row.start],
          [u, row.elevation + rail.height * 0.5, row.start + config.rowPitch],
          rail.radius * 0.68,
        ),
      );
      rails.push(
        beam(
          [u, previousY, row.start],
          [u, previousY + rail.height, row.start],
          rail.radius,
        ),
        beam(
          [u, previousY + rail.height, row.start],
          [u, row.elevation + rail.height, row.start + config.rowPitch],
          rail.radius,
        ),
      );
    }
  }

  const topY = rows[rows.length - 1].elevation;
  const rear = length - 0.075;
  for (const x of [-width / 2, width / 2]) {
    rails.push(
      beam([x, topY, rear], [x, topY + rail.height, rear], rail.radius),
    );
    const firstY = rows[0].elevation + rail.height;
    rails.push(
      beam([x, rows[0].elevation, 0.18], [x, firstY, 0.18], rail.radius),
    );
    rails.push(
      beam([x, firstY, 0.18], [x, topY + rail.height, rear], rail.radius),
    );
    for (const { center, elevation } of rows) {
      rails.push(
        beam(
          [x, elevation, center],
          [x, elevation + rail.height, center],
          rail.radius,
        ),
      );
    }
  }
  for (let x = -width / 2 + 2; x < width / 2; x += 2) {
    rails.push(
      beam([x, topY, rear], [x, topY + rail.height, rear], rail.radius),
    );
  }
  for (const y of [topY + rail.height, topY + rail.height * 0.55]) {
    rails.push(beam([-width / 2, y, rear], [width / 2, y, rear], rail.radius));
  }
  return { config, treads, risers, staircases, edgeLights, rails, plates };
}

const grandstands = sectionLayouts
  .filter(({ config }) => config.firstRise > 0)
  .map(buildGrandstand);

export function Grandstand() {
  return grandstands.map(
    ({ config, treads, risers, staircases, edgeLights, rails, plates }) => (
      <group
        key={config.id}
        name={config.name}
        position={config.origin}
        rotation-y={config.rotationY}
      >
        <Parts
          parts={treads}
          color="#69717d"
          surface="concrete"
          receiveShadow
        />
        <Parts parts={risers} color="#a3a9b2" />
        <Parts
          parts={staircases}
          color="#83868a"
          surface="concrete"
          receiveShadow
        />
        <Parts parts={edgeLights} color="#93c4df" emissive />
        <Parts parts={plates} color="#a3aab4" metalness={0.53} />
        <Parts
          parts={rails}
          color="#9eacb7"
          round
          roughness={0.42}
          metalness={0.64}
        />
      </group>
    ),
  );
}
