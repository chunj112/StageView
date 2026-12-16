
import { writeFileSync } from 'node:fs';
import { venueConfig } from '../../../frontend/src/config/venueConfig.ts';
import { stageTarget } from '../../../frontend/src/features/venue3d/camera/seatedPose.ts';
import { seatsByInstance } from '../../../frontend/src/features/venue3d/seating/venueLayout.ts';

const output = process.argv[2];
if (!output || seatsByInstance.length !== 1200) {
  throw new Error('Provide a snapshot path and use the 1,200-seat runtime layout.');
}
const { width, height, length } = venueConfig.venue;
const sections = venueConfig.sections.map(({ id, name, category }) => ({
  id, name, category,
}));
writeFileSync(output, JSON.stringify({
  venue: { width, height, length }, sections, stageTarget: stageTarget.toArray(),
  seats: seatsByInstance,
}) + '\n');
