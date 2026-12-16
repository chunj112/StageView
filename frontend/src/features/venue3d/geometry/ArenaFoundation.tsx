import { venueConfig } from '../../../config/venueConfig';
import { Parts, RoundedSlab, type Part } from './primitives';
import { sectionLayouts, sectionToWorld } from '../seating/venueLayout';

const { venue } = venueConfig;

const floorMarks: Part[] = [];
const aisleLights: Part[] = [];
for (const { config, length, blocks, aisles } of sectionLayouts) {
  if (config.firstRise > 0) continue;
  for (const { start, width } of blocks) {
    floorMarks.push({
      position: sectionToWorld(config, [start + width / 2, 0.009, length / 2]),
      size: [width - 0.12, 0.016, length],
    });
  }
  for (const { start, width } of aisles) {
    for (const u of [start + 0.12, start + width - 0.12]) {
      aisleLights.push({
        position: sectionToWorld(config, [u, 0.014, length / 2]),
        size: [0.041, 0.022, length],
      });
    }
  }
}

export function ArenaFoundation() {
  const baseY = -venue.floorThickness - venue.foundationDepth;
  return (
    <>
      <RoundedSlab
        position={[0, baseY, 0]}
        depth={venue.foundationDepth}
        width={venue.width}
        length={venue.length}
        radius={venue.cornerRadius}
        color="#323b4a"
        surface="concrete"
      />
      <RoundedSlab
        position={[0, baseY + 0.18, 0]}
        depth={0.06}
        width={venue.width + 0.04}
        length={venue.length + 0.04}
        radius={venue.cornerRadius}
        color="#777e8e"
      />
      <RoundedSlab
        position={[0, -venue.floorThickness, 0]}
        depth={venue.floorThickness}
        width={venue.width - 0.35}
        length={venue.length - 0.35}
        radius={venue.cornerRadius}
        color="#535557"
        surface="concrete"
        receiveShadow
      />
      <Parts
        parts={floorMarks}
        color="#373b4a"
        surface="carpet"
        receiveShadow
      />
      <Parts parts={aisleLights} color="#afa4d0" emissive />
    </>
  );
}
