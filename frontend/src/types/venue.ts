export type Position3 = [x: number, y: number, z: number];

export type SeatCategory = 'VIP' | 'PREMIUM' | 'STANDARD';

// Event inventory owns this value independently of the physical seat.
export type SeatStatus = 'AVAILABLE' | 'HELD' | 'SOLD' | 'BLOCKED';

export interface Seat {
  id: string;
  sectionId: string;
  blockId: string;
  row: number;
  number: number;
  position: Position3;
  rotationY: number;
  eyeHeight: number;
  eyePosition: Position3;
  category: SeatCategory;
}

export interface Section {
  id: string;
  name: string;
  seats: Seat[];
}

export interface VenueLayout {
  sections: Section[];
}
