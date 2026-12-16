import type { Seat, SeatStatus } from '../../../types/venue';
import { seatsByInstance, venueLayout } from './venueLayout';

export const seatById = new Map(seatsByInstance.map((seat) => [seat.id, seat]));
export const sectionById = new Map(
  venueLayout.sections.map((section) => [section.id, section]),
);

const prices = { VIP: 3200000, PREMIUM: 1850000, STANDARD: 950000 };
const exceptions: SeatStatus[] = ['SOLD', 'HELD', 'BLOCKED'];

function demoStatus(id: string): SeatStatus {
  const hash = Array.from(id).reduce(
    (value, character) =>
      (Math.imul(value, 31) + character.charCodeAt(0)) >>> 0,
    0,
  );
  return exceptions[hash % 23] ?? 'AVAILABLE';
}

export const demoInventory = new Map(
  seatsByInstance.map((seat) => [
    seat.id,
    { price: prices[seat.category], status: demoStatus(seat.id) },
  ]),
);

export const money = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
});

export function seatLabel(seat: Seat) {
  return `${sectionById.get(seat.sectionId)?.name}, row ${seat.row}, seat ${seat.number}`;
}
