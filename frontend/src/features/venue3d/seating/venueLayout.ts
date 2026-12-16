import {
  venueConfig,
  type SeatingSectionConfig,
} from '../../../config/venueConfig';
import type {
  Position3,
  Seat,
  Section,
  VenueLayout,
} from '../../../types/venue';

const { stage, seating } = venueConfig;

export function sectionToWorld(
  config: SeatingSectionConfig,
  [u, y, v]: Position3,
): Position3 {
  const [x, base, z] = config.origin;
  const cos = Math.cos(config.rotationY);
  const sin = Math.sin(config.rotationY);
  return [x + u * cos + v * sin, base + y, z - u * sin + v * cos];
}

export function describeSection(config: SeatingSectionConfig) {
  const blockWidth =
    config.seatsPerBlock * config.seatPitch + seating.blockSideClearance * 2;
  const stride = blockWidth + config.aisleWidth;
  const width = config.blockCount * stride - config.aisleWidth;
  const blocks = Array.from({ length: config.blockCount }, (_, index) => ({
    id: `${config.id}-${String.fromCharCode(65 + index)}`,
    start: -width / 2 + index * stride,
    width: blockWidth,
  }));
  const aisles = blocks.slice(0, -1).map(({ start }) => ({
    start: start + blockWidth,
    width: config.aisleWidth,
  }));
  const rows = Array.from({ length: config.rows }, (_, index) => ({
    number: index + 1,
    start: index * config.rowPitch,
    center: (index + 0.5) * config.rowPitch,
    elevation: config.firstRise + index * config.tierRise,
  }));
  return {
    config,
    width,
    length: config.rows * config.rowPitch,
    blocks,
    aisles,
    rows,
  };
}

export function getSeatEyePosition({
  position: [x, y, z],
  eyeHeight,
}: Pick<Seat, 'position' | 'eyeHeight'>): Position3 {
  return [x, y + eyeHeight, z];
}

function generateSection({
  config,
  blocks,
  rows,
}: ReturnType<typeof describeSection>): Section {
  const seats = rows.flatMap(({ number: row, center, elevation }) =>
    blocks.flatMap((block) =>
      Array.from({ length: config.seatsPerBlock }, (_, index): Seat => {
        const number = index + 1;
        const u =
          block.start +
          seating.blockSideClearance +
          (index + 0.5) * config.seatPitch;
        const position = sectionToWorld(config, [u, elevation, center]);
        const [x, , z] = position;
        const eyeHeight = seating.seatedEyeHeight;
        const stageYaw = Math.atan2(x, z - stage.centerZ);
        return {
          id: `${block.id}-${row}-${number}`,
          sectionId: config.id,
          blockId: block.id,
          row,
          number,
          position,
          rotationY:
            config.firstRise > 0
              ? stageYaw
              : Math.max(
                  -seating.floorMaxYaw,
                  Math.min(seating.floorMaxYaw, stageYaw),
                ),
          eyeHeight,
          eyePosition: getSeatEyePosition({ position, eyeHeight }),
          category: config.category,
        };
      }),
    ),
  );
  return { id: config.id, name: config.name, seats };
}

export const sectionLayouts = venueConfig.sections.map(describeSection);
export const venueLayout: VenueLayout = {
  sections: sectionLayouts.map(generateSection),
};

// All chair parts use the same instance ordering. Inventory keys on Seat.id.
export const seatsByInstance = venueLayout.sections.flatMap(
  (section) => section.seats,
);

export function getSeatIdForInstance(instanceId: number): string | undefined {
  return seatsByInstance[instanceId]?.id;
}
