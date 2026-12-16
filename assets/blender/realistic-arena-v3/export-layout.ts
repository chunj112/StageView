import { writeFileSync } from 'node:fs';
import { seatsByInstance } from '../../../frontend/src/features/venue3d/seating/venueLayout.ts';

const output = process.argv[2];
if (!output || seatsByInstance.length !== 1200) throw new Error('Expected an output path and 1,200 seats');
const seats = seatsByInstance.map(({ id, sectionId, blockId, position, rotationY, eyeHeight, eyePosition }) => ({
  id, sectionId, blockId, position, rotationY, eyeHeight, eyePosition,
}));
writeFileSync(output, JSON.stringify(seats));
