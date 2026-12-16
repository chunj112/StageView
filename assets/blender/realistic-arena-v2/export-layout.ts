import { writeFileSync } from 'node:fs';
import { seatsByInstance } from '../../../frontend/src/features/venue3d/seating/venueLayout.ts';

const target = process.argv[2];
if (!target) throw new Error('Provide the output JSON path.');
const layout = seatsByInstance.map(({ id, sectionId, position, rotationY, eyeHeight }) => ({
  id, sectionId, position, rotationY, eyeHeight,
}));
if (layout.length !== 1200) throw new Error('Expected all 1,200 seats.');
writeFileSync(target, JSON.stringify(layout));
