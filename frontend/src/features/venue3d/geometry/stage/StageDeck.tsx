import { venueConfig } from '../../../../config/venueConfig';
import { beam, Parts, RoundedSlab, type Part } from '../primitives';

const { stage } = venueConfig;
const { runway, thrust, stairs, barrier, backstage } = stage;
const front = stage.centerZ + stage.depth / 2;
const runwayStart = front - 0.75;

const decks = [
  {
    z: stage.centerZ,
    y: 0,
    width: stage.width,
    length: stage.depth,
    radius: stage.radius,
  },
  {
    z: (runwayStart + runway.endZ) / 2,
    y: -0.018,
    width: runway.width,
    length: runway.endZ - runwayStart,
    radius: runway.radius,
  },
  {
    z: runway.endZ,
    y: 0.02,
    width: thrust.width,
    length: thrust.depth,
    radius: thrust.radius,
  },
];

const stairTreads: Part[] = [];
const stairNoses: Part[] = [];
const rails: Part[] = [];
const barriers: Part[] = [];
const backstageFrames: Part[] = [];
const backstagePanels: Part[] = [];
const stageSideClearance = 0.8;
const stepRise = stage.elevation / stairs.steps;

for (const side of [-1, 1]) {
  const stairX = side * stairs.x;
  for (let step = 0; step < stairs.steps; step++) {
    const elevation = stage.elevation - stepRise * (step + 1);
    const depth = front + stairs.tread * (step + 0.5);
    if (elevation <= 0.01) continue;
    stairTreads.push({
      position: [stairX, elevation / 2, depth],
      size: [stairs.width, elevation, stairs.tread],
    });
    stairNoses.push({
      position: [stairX, elevation + 0.01, depth + stairs.tread / 2 - 0.042],
      size: [stairs.width, 0.02, 0.08],
    });
  }
  const x = stairX + side * (stairs.width / 2 - 0.07);
  const lowerZ = front + stairs.tread * (stairs.steps - 1);
  const lower: [number, number, number] = [x, 1.03, lowerZ];
  const higher: [number, number, number] = [x, stage.elevation + 1.03, front];
  rails.push(
    beam(lower, higher, 0.038),
    beam([x, 0, lowerZ], lower, 0.038),
    beam([x, stage.elevation, front], higher, 0.038),
  );

  const span = barrier.outerSpan - barrier.runwayClearance;
  const center = side * (barrier.runwayClearance + span / 2);
  const z = front + barrier.setback;
  barriers.push({
    position: [center, barrier.height * 0.42, z],
    size: [span, barrier.height * 0.76, 0.1],
  });
  rails.push(
    beam(
      [side * barrier.runwayClearance, barrier.height, z],
      [side * barrier.outerSpan, barrier.height, z],
      0.045,
    ),
  );
  for (let index = 0; index <= 8; index++) {
    const upright = side * (barrier.runwayClearance + (span * index) / 8);
    rails.push(beam([upright, 0, z], [upright, barrier.height, z], 0.046));
  }

  const backstageX = side * (backstage.width / 2 - stageSideClearance);
  backstageFrames.push({
    position: [
      backstageX,
      backstage.height / 2,
      backstage.z + backstage.depth / 2,
    ],
    size: [0.23, backstage.height, 0.23],
  });
  for (let bay = 0; bay < 6; bay++) {
    backstagePanels.push({
      position: [
        (side * (bay + 0.5) * backstage.width) / 12,
        backstage.height / 2,
        backstage.z,
      ],
      size: [backstage.width / 12 - 0.055, backstage.height, backstage.depth],
    });
  }
}
backstageFrames.push({
  position: [0, backstage.height, backstage.z + backstage.depth / 2],
  size: [backstage.width, 0.23, 0.23],
});

export function StageDeck() {
  return (
    <>
      <Parts
        parts={backstagePanels}
        color="#30333d"
        surface="rubber"
        castShadow
      />
      <Parts parts={backstageFrames} color="#697380" metalness={0.5} />
      {decks.map(({ z, y, width, length, radius }) => (
        <group key={z} position-y={y}>
          <RoundedSlab
            position={[0, 0, z]}
            width={width}
            length={length}
            radius={radius}
            depth={stage.elevation - stage.facadeBand}
            color="#30313b"
            surface="rubber"
            castShadow
          />
          <RoundedSlab
            position={[0, stage.elevation - stage.facadeBand, z]}
            width={width + 0.055}
            length={length + 0.055}
            radius={radius}
            depth={0.095}
            color="#c6b1f2"
            emissive
          />
          <RoundedSlab
            position={[0, stage.elevation - stage.facadeBand + 0.095, z]}
            width={width + stage.deckLip}
            length={length + stage.deckLip}
            radius={radius}
            depth={stage.facadeBand - 0.095}
            color="#535563"
            surface="rubber"
            receiveShadow
          />
        </group>
      ))}
      <Parts parts={stairTreads} color="#636977" surface="rubber" />
      <Parts parts={stairNoses} color="#c4c3cf" emissive />
      <Parts parts={barriers} color="#4c5661" surface="rubber" castShadow />
      <Parts parts={rails} color="#96a3b9" round metalness={0.42} />
    </>
  );
}
