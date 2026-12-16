import { expect, it } from 'vitest';
import { venueConfig } from '../../../config/venueConfig';
import { createSeatFrame, createUpholstery } from './SeatGeometry';

it('keeps both graphics geometries inside the seat footprint and below the eye', () => {
  const { seat, seatedEyeHeight } = venueConfig.seating;
  for (const geometry of [createSeatFrame(), createUpholstery()]) {
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    expect(min.x).toBeGreaterThanOrEqual(-seat.width / 2 - 0.01);
    expect(max.x).toBeLessThanOrEqual(seat.width / 2 + 0.01);
    expect(min.z).toBeGreaterThanOrEqual(-seat.depth / 2 - 0.01);
    expect(max.z).toBeLessThanOrEqual(seat.depth / 2 + 0.01);
    expect(max.y).toBeLessThan(seatedEyeHeight - 0.2);
    geometry.dispose();
  }
});
