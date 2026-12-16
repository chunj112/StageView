import { expect, it } from 'vitest';
import { demoInventory } from '../venue3d/seating/demoInventory';
import { seatsByInstance } from '../venue3d/seating/venueLayout';
import { defaultSeatFilters, filterSeats } from './seatFilters';

it('combines price, status, section and a case-insensitive seat ID', () => {
  const sample = seatsByInstance.find(
    (seat) =>
      seat.category === 'VIP' &&
      demoInventory.get(seat.id)?.status === 'AVAILABLE',
  )!;
  const price = demoInventory.get(sample.id)!.price;
  const filters = {
    ...defaultSeatFilters,
    section: sample.sectionId,
    category: sample.category,
    available: true,
    budget: price,
    code: sample.id.toUpperCase(),
  };
  expect(filterSeats(filters, demoInventory).map(({ id }) => id)).toEqual([
    sample.id,
  ]);
  expect(
    filterSeats({ ...filters, budget: price - 1 }, demoInventory),
  ).toHaveLength(0);
});
it('excludes spans separated by a gap or block boundary', () => {
  const row = seatsByInstance
    .filter((seat) => seat.blockId === 'vip-floor-A' && seat.row === 1)
    .slice(0, 5);
  const reversedBlock = {
    ...row[4],
    id: 'other-block-seat',
    blockId: 'vip-floor-B',
  };
  const seats = [...row.slice(0, 4), reversedBlock];
  const offers = new Map(
    seats.map(({ id }) => [id, { price: 1, status: 'AVAILABLE' as const }]),
  );
  expect(
    filterSeats({ ...defaultSeatFilters, adjacent: 4 }, offers, seats).map(
      ({ id }) => id,
    ),
  ).toEqual(row.slice(0, 4).map(({ id }) => id));
  expect(
    filterSeats({ ...defaultSeatFilters, adjacent: 5 }, offers, seats),
  ).toHaveLength(0);
});
