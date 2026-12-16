import {
  AssetInstances,
  type AssetPlacement,
} from '../../assets/AssetInstances';
import { useArenaAsset } from '../../assets/useArenaAsset';
import { StageScreens } from './StageScreens';
import { venueConfig } from '../../../../config/venueConfig';
import type { Position3 } from '../../../../types/venue';
import { beam, Parts, type Part } from '../primitives';

const { truss, speaker, fixtures } = venueConfig.stage;
const trussMembers: Part[] = [];
const lineArray: AssetPlacement[] = [];
const subs: Part[] = [];
const ports: Part[] = [];
const yokes: Part[] = [];
const cabinets: Part[] = [];
const grilles: Part[] = [];
const speakerSupports: Part[] = [];
const fixtureHousings: Part[] = [];
const fixtureLenses: Part[] = [];
const coolLenses: Part[] = [];
const spanStart = -truss.span / 2;
const spanEnd = truss.span / 2;

for (const z of [truss.z - truss.depth / 2, truss.z + truss.depth / 2]) {
  const lower = truss.lowerY;
  const upper = lower + truss.size;
  trussMembers.push(
    beam([spanStart, lower, z], [spanEnd, lower, z], 0.085),
    beam([spanStart, upper, z], [spanEnd, upper, z], 0.085),
  );
  for (let index = 0; index < truss.bays; index++) {
    const x = spanStart + (truss.span * index) / truss.bays;
    const nextX = spanStart + (truss.span * (index + 1)) / truss.bays;
    trussMembers.push(
      beam([x, lower, z], [nextX, upper, z], 0.047),
      beam([x, upper, z], [nextX, lower, z], 0.047),
      beam([x, upper, z], [x, lower, z], 0.058),
    );
  }
  trussMembers.push(beam([spanEnd, lower, z], [spanEnd, upper, z], 0.07));
}

for (const x of [spanStart, 0, spanEnd]) {
  const back = truss.z - truss.depth / 2;
  const front = truss.z + truss.depth / 2;
  const upper = truss.lowerY + truss.size;
  trussMembers.push(
    beam([x, upper, back], [x, upper, front], 0.077),
    beam([x, truss.lowerY, back], [x, truss.lowerY, front], 0.077),
  );
}

for (const side of [-1, 1]) {
  const x = speaker.x * side;
  for (const offset of [-0.28, 0.28]) {
    speakerSupports.push(
      beam(
        [x + offset, truss.lowerY, speaker.z],
        [x + offset, speaker.topY, speaker.z],
        0.037,
      ),
    );
  }
  for (let index = 0; index < speaker.count; index++) {
    const y = speaker.topY - speaker.pitch * (index + 0.5);
    const z = speaker.z + index * index * 0.014;
    const rotation: Position3 = [index * 0.062, 0, 0];
    lineArray.push({ position: [x, y, z], rotation });
    cabinets.push({ position: [x, y, z], size: speaker.cabinet, rotation });
    grilles.push({
      position: [x, y - 0.07, z + 0.405],
      size: [0.87, 0.38, 0.063],
      rotation,
    });
  }
  for (let row = 0; row < 2; row++) {
    const y = (row + 0.5) * speaker.sub[1];
    subs.push({ position: [x, y, speaker.z + 3.3], size: speaker.sub });
    for (const dx of [-0.25, 0.25])
      ports.push({
        position: [x + dx, y, speaker.z + 3.836],
        size: [0.195, 0.04, 0.195],
        rotation: [Math.PI / 2, 0, 0],
      });
    subs.push({
      position: [x, y, speaker.z + 3.8],
      size: [0.99, 0.51, 0.055],
    });
  }
}

for (let index = 0; index < fixtures.count; index++) {
  const x = (index / (fixtures.count - 1) - 0.5) * (truss.span - 4);
  const { y, z, lens, headLength } = fixtures;
  const rotation: Position3 = [Math.PI * 0.71, 0, 0];
  yokes.push({ position: [x, y + 0.12, z], size: [0.48, 0.13, 0.32] });
  for (const dx of [-0.225, 0.225])
    yokes.push({ position: [x + dx, y - 0.055, z], size: [0.055, 0.38, 0.16] });
  fixtureHousings.push({
    position: [x, y, z],
    size: [lens * 1.6, headLength, lens * 1.6],
    rotation,
  });
  const group = index % 2 === 0 ? fixtureLenses : coolLenses;
  group.push({
    position: [x, y - 0.15, z + 0.2],
    size: [lens, 0.065, lens],
    rotation,
  });
  speakerSupports.push(
    beam([x, y, z], [x, truss.lowerY, truss.z + truss.depth / 2], 0.052),
  );
}

export function StageProduction() {
  const assets = useArenaAsset('lineArray');
  return (
    <>
      <Parts parts={trussMembers} color="#a5acca" round metalness={0.57} />
      <Parts parts={speakerSupports} color="#59667f" round metalness={0.45} />
      {assets ? (
        assets.map((mesh) => (
          <AssetInstances key={mesh.name} mesh={mesh} placements={lineArray} />
        ))
      ) : (
        <>
          <Parts parts={cabinets} color="#292d36" surface="rubber" />
          <Parts parts={grilles} color="#515968" metalness={0.37} />
        </>
      )}
      <Parts parts={subs} color="#303740" surface="rubber" />
      <Parts parts={ports} color="#181b23" round metalness={0.2} />
      <Parts parts={yokes} color="#555c6c" metalness={0.5} />
      <Parts parts={fixtureHousings} color="#333850" round />
      <Parts parts={fixtureLenses} color="#cfabff" round emissive />
      <Parts parts={coolLenses} color="#80eeff" round emissive />
      <StageScreens />
    </>
  );
}
