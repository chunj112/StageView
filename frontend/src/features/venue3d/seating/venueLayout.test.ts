import { describe, expect, it } from 'vitest';
import { venueConfig } from '../../../config/venueConfig';
import type { Seat } from '../../../types/venue';
import {
  getSeatEyePosition,
  getSeatIdForInstance,
  seatsByInstance,
  sectionLayouts,
  venueLayout,
} from './venueLayout';

const { stage, seating, venue } = venueConfig;
const seatHalf = [seating.seat.width / 2, seating.seat.depth / 2];

function axes(rotation: number) {
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  return [
    [cos, -sin],
    [sin, cos],
  ];
}

function dot(a: number[], b: number[]) {
  return a[0] * b[0] + a[1] * b[1];
}

function extent(basis: number[][], axis: number[]) {
  return basis.reduce(
    (sum, direction, index) =>
      sum + seatHalf[index] * Math.abs(dot(direction, axis)),
    0,
  );
}

function overlaps(a: Seat, b: Seat) {
  const delta = [a.position[0] - b.position[0], a.position[2] - b.position[2]];
  if (
    Math.hypot(...delta) >= Math.hypot(seating.seat.width, seating.seat.depth)
  )
    return false;
  const aAxes = axes(a.rotationY);
  const bAxes = axes(b.rotationY);
  return [...aAxes, ...bAxes].every(
    (axis) =>
      Math.abs(dot(delta, axis)) <
      extent(aAxes, axis) + extent(bAxes, axis) - 1e-7,
  );
}

describe('arena seating layout', () => {
  it('generates 1,200 seats with the requested section counts and stable unique IDs', () => {
    expect(seatsByInstance).toHaveLength(1200);
    expect(
      venueLayout.sections.map(({ id, seats }) => [id, seats.length]),
    ).toEqual([
      ['vip-floor', 240],
      ['premium-floor', 360],
      ['left-grandstand', 200],
      ['right-grandstand', 200],
      ['rear-grandstand', 200],
    ]);
    expect(new Set(seatsByInstance.map(({ id }) => id)).size).toBe(1200);
    for (const { config, blocks } of sectionLayouts) {
      const section = venueLayout.sections.find(({ id }) => id === config.id);
      for (const block of blocks) {
        expect(
          section?.seats.filter(({ blockId }) => blockId === block.id),
        ).toHaveLength(config.rows * config.seatsPerBlock);
      }
    }
  });

  it('keeps every rotated chair footprint inside its seat block and tier', () => {
    for (const { config, rows, blocks, aisles } of sectionLayouts) {
      const [uAxis, vAxis] = axes(config.rotationY);
      const [x, , z] = config.origin;
      const section = venueLayout.sections.find(({ id }) => id === config.id)!;
      for (const seat of section.seats) {
        const block = blocks.find(({ id }) => id === seat.blockId)!;
        const delta = [seat.position[0] - x, seat.position[2] - z];
        const u = dot(delta, uAxis);
        const v = dot(delta, vAxis);
        const basis = axes(seat.rotationY);
        const uExtent = extent(basis, uAxis);
        const vExtent = extent(basis, vAxis);
        const row = rows[seat.row - 1];
        expect(u - uExtent).toBeGreaterThan(block.start);
        expect(u + uExtent).toBeLessThan(block.start + block.width);
        expect(v - vExtent).toBeGreaterThan(row.start);
        expect(v + vExtent).toBeLessThan(row.start + config.rowPitch);
        expect(
          aisles.every(
            ({ start, width }) =>
              u + uExtent < start || u - uExtent > start + width,
          ),
        ).toBe(true);
        expect(seat.position[1]).toBeCloseTo(config.origin[1] + row.elevation);
      }
    }
  });

  it('has no overlapping seats, even across block or section boundaries', () => {
    for (let i = 0; i < seatsByInstance.length; i++) {
      for (let j = i + 1; j < seatsByInstance.length; j++) {
        if (overlaps(seatsByInstance[i], seatsByInstance[j])) {
          throw new Error(
            `${seatsByInstance[i].id} overlaps ${seatsByInstance[j].id}`,
          );
        }
      }
    }
  });

  it('keeps seats clear of the stage, thrust and wall footprint', () => {
    const front = stage.centerZ + stage.depth / 2;
    const thrustFront = stage.runway.endZ + stage.thrust.depth / 2;
    for (const {
      position: [x, , z],
      rotationY,
    } of seatsByInstance) {
      const basis = axes(rotationY);
      const xExtent = extent(basis, [1, 0]);
      const zExtent = extent(basis, [0, 1]);
      expect(Math.abs(x) + xExtent).toBeLessThan(
        venue.width / 2 - venue.wall.inset - venue.wall.thickness,
      );
      expect(Math.abs(z) + zExtent).toBeLessThan(
        venue.length / 2 - venue.wall.inset - venue.wall.thickness,
      );
      expect(
        z - zExtent > front || Math.abs(x) - xExtent > stage.width / 2,
      ).toBe(true);
      expect(
        z - zExtent > thrustFront ||
          Math.abs(x) - xExtent > stage.thrust.width / 2,
      ).toBe(true);
    }
  });

  it('uses finite coordinates, points toward the stage and adds eye height in world space', () => {
    for (const seat of seatsByInstance) {
      const [x, y, z] = seat.position;
      expect(
        [...seat.position, ...seat.eyePosition, seat.rotationY].every(
          Number.isFinite,
        ),
      ).toBe(true);
      expect(seat.eyeHeight).toBe(1.2);
      expect(seat.eyePosition).toEqual([x, y + 1.2, z]);
      expect(getSeatEyePosition(seat)).toEqual(seat.eyePosition);
      const stageDirection = [-x, stage.centerZ - z];
      const forward = [-Math.sin(seat.rotationY), -Math.cos(seat.rotationY)];
      const alignment =
        dot(stageDirection, forward) / Math.hypot(...stageDirection);
      expect(alignment).toBeGreaterThan(0.85);
      if (seat.category === 'STANDARD') expect(alignment).toBeCloseTo(1);
      else expect(y).toBe(0);
    }
  });

  it('maps both ends and all intermediate instance indices to business IDs', () => {
    const ids = venueLayout.sections.flatMap(({ seats }) =>
      seats.map(({ id }) => id),
    );
    expect(ids.map((_, index) => getSeatIdForInstance(index))).toEqual(ids);
    expect(getSeatIdForInstance(-1)).toBeUndefined();
    expect(getSeatIdForInstance(ids.length)).toBeUndefined();
    expect(getSeatIdForInstance(17.5)).toBeUndefined();
  });
});
