import type { Position3, SeatCategory } from '../types/venue';

export interface SeatingSectionConfig {
  id: string;
  name: string;
  category: SeatCategory;
  origin: Position3;
  rotationY: number;
  rows: number;
  blockCount: number;
  seatsPerBlock: number;
  seatPitch: number;
  rowPitch: number;
  aisleWidth: number;
  firstRise: number;
  tierRise: number;
}

const venue = {
  width: 62,
  length: 82,
  height: 18,
  cornerRadius: 6,
  foundationDepth: 1.1,
  floorThickness: 0.25,
  wall: {
    inset: 0.75,
    thickness: 0.56,
    stageHeight: 15.2,
    cutawayHeight: 0.85,
    flankLength: 25,
    doorWidth: 2.8,
    doorHeight: 2.65,
    doorOffset: 21.8,
    cornerSegments: 12,
    ribSpacing: 4,
    roofBeamSpan: 6,
  },
};

const stage = {
  width: 25,
  depth: 12,
  elevation: 1.55,
  centerZ: -30.5,
  radius: 1.1,
  facadeBand: 0.27,
  deckLip: 0.16,
  runway: { width: 3.5, endZ: -14.8, radius: 0.35 },
  thrust: { width: 5.4, depth: 3.7, radius: 1.15 },
  screen: {
    z: -34.5,
    bottom: 2.05,
    width: 16.5,
    height: 7.6,
    depth: 0.36,
    sideX: 10.9,
    sideWidth: 3.1,
    sideHeight: 6.05,
    sideYaw: 0.24,
  },
  truss: {
    span: 27.4,
    lowerY: 10.8,
    depth: 4.5,
    z: -31.3,
    size: 0.68,
    bays: 16,
  },
  speaker: {
    x: 13.1,
    z: -29.7,
    topY: 10.1,
    count: 7,
    pitch: 0.53,
    cabinet: [0.95, 0.49, 0.83] as Position3,
    sub: [1.14, 0.66, 0.97] as Position3,
  },
  stairs: { x: 11.15, width: 1.8, steps: 7, tread: 0.33 },
  barrier: {
    setback: 3.25,
    height: 1.04,
    outerSpan: 10.7,
    runwayClearance: 2.15,
  },
  backstage: { width: 29, height: 9.8, depth: 3.1, z: -37.45 },
  fixtures: { count: 9, lens: 0.175, headLength: 0.47, y: 10.23, z: -28.95 },
};

const seating = {
  seatedEyeHeight: 1.2,
  blockSideClearance: 0.08,
  floorMaxYaw: 0.26,
  seat: { width: 0.65, depth: 0.55, height: 0.91, cushionY: 0.47 },
  stairsPerTier: 4,
  rail: { height: 1.04, radius: 0.034 },
};

const terraces = {
  category: 'STANDARD',
  rows: 5,
  blockCount: 4,
  seatsPerBlock: 10,
  seatPitch: 0.88,
  rowPitch: 2.05,
  aisleWidth: 1.75,
  firstRise: 0.54,
  tierRise: 0.68,
} as const;

const sections: SeatingSectionConfig[] = [
  {
    id: 'vip-floor',
    name: 'VIP Floor',
    category: 'VIP',
    origin: [0, 0, -13.9],
    rotationY: 0,
    rows: 8,
    blockCount: 2,
    seatsPerBlock: 15,
    seatPitch: 0.73,
    rowPitch: 1.08,
    aisleWidth: 6.25,
    firstRise: 0,
    tierRise: 0,
  },
  {
    id: 'premium-floor',
    name: 'Premium Floor',
    category: 'PREMIUM',
    origin: [0, 0, -2.0],
    rotationY: 0,
    rows: 12,
    blockCount: 3,
    seatsPerBlock: 10,
    seatPitch: 0.75,
    rowPitch: 1.23,
    aisleWidth: 1.85,
    firstRise: 0,
    tierRise: 0,
  },
  {
    ...terraces,
    id: 'left-grandstand',
    name: 'Left Grandstand',
    origin: [-16.4, 0, -2.7],
    rotationY: -Math.PI / 2,
  },
  {
    ...terraces,
    id: 'right-grandstand',
    name: 'Right Grandstand',
    origin: [16.4, 0, -2.7],
    rotationY: Math.PI / 2,
  },
  {
    ...terraces,
    id: 'rear-grandstand',
    name: 'Rear Grandstand',
    origin: [0, 0, 17.5],
    rotationY: 0,
  },
];

export const seatCategoryColors: Record<SeatCategory, string> = {
  VIP: '#f4b84d',
  PREMIUM: '#a887ff',
  STANDARD: '#4ac2df',
};

export const venueConfig = { venue, stage, seating, sections };
