import type { Seat, SeatCategory, SeatStatus } from '../../types/venue';
import { seatsByInstance } from '../venue3d/seating/venueLayout';

export interface SeatFilters {
  section: string;
  category: SeatCategory | '';
  budget: number;
  available: boolean;
  adjacent: number;
  code: string;
}
export const defaultSeatFilters: SeatFilters = {
  section: '',
  category: '',
  budget: 0,
  available: false,
  adjacent: 1,
  code: '',
};

export type Offer = { price: number; status: SeatStatus };
export function filterSeats(
  filters: SeatFilters,
  offers: ReadonlyMap<string, Offer>,
  seats: readonly Seat[] = seatsByInstance,
) {
  const code = filters.code.toLowerCase().trim();
  const exact =
    Boolean(code) && seats.some(({ id }) => id.toLowerCase() === code);
  const matchesCode = (seat: Seat) =>
    exact
      ? seat.id.toLowerCase() === code
      : seat.id.toLowerCase().includes(code);
  const candidates = seats.filter((seat) => {
    const offer = offers.get(seat.id);
    return (
      offer &&
      (!filters.section || seat.sectionId === filters.section) &&
      (!filters.category || seat.category === filters.category) &&
      (!filters.budget || offer.price <= filters.budget) &&
      (!(filters.available || filters.adjacent > 1) ||
        offer.status === 'AVAILABLE')
    );
  });
  if (filters.adjacent < 2) return candidates.filter(matchesCode);
  const rows = new Map<string, Seat[]>();
  for (const seat of candidates) {
    const rowId = `${seat.blockId}:${seat.row}`;
    if (!rows.has(rowId)) rows.set(rowId, []);
    rows.get(rowId)?.push(seat);
  }
  const eligible = new Set<string>();
  for (const row of rows.values()) {
    row.sort((a, b) => a.number - b.number);
    for (let i = 0; i + filters.adjacent <= row.length; i++) {
      if (
        row[i + filters.adjacent - 1].number - row[i].number ===
        filters.adjacent - 1
      ) {
        row
          .slice(i, i + filters.adjacent)
          .forEach((seat) => eligible.add(seat.id));
      }
    }
  }
  return candidates.filter(
    (seat) => eligible.has(seat.id) && matchesCode(seat),
  );
}
