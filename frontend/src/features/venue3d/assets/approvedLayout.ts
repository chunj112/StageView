
import type { Position3, Seat } from '../../../types/venue';
import { stageTarget } from '../camera/seatedPose';
import { seatsByInstance } from '../seating/venueLayout';

export const layoutVersion = 'stageview-arena-v1';
export type ChairType = 'floor' | 'grandstand';
export type AssetBounds = { min: Position3; max: Position3 };
export type ApprovedSeat = Seat & {
  seatType: ChairType;
  instanceId: number;
  layoutIndex: number;
};

export type ApprovedLayout = {
  layoutId: string;
  layoutVersion: string;
  stageTarget: Position3;
  sightlineTargets: Record<'stage_center' | 'led_center', Position3>;
  sections: { id: string; bounds: AssetBounds }[];
  blocks: { id: string; sectionId: string; bounds: AssetBounds }[];
  seatAssets: Record<ChairType, string>;
  seatOverviewAssets: Record<ChairType, string>;
  seats: ApprovedSeat[];
  cameras: { DEFAULT_OVERVIEW: { position: Position3 } };
};

export class LayoutMismatch extends Error {}

const equals = (a: number, b: number) => Math.abs(a - b) < 1e-8;
function samePoint(a: number[], b: Position3) {
  return a.length === 3 && a.every((value, index) => equals(value, b[index]));
}

export function validateApprovedLayout(layout: ApprovedLayout) {
  const instances = { floor: 0, grandstand: 0 };
  if (
    layout.layoutId !== layoutVersion ||
    layout.layoutVersion !== layoutVersion ||
    layout.seats.length !== seatsByInstance.length ||
    !samePoint(layout.stageTarget, stageTarget.toArray()) ||
    !samePoint(layout.sightlineTargets.stage_center, layout.stageTarget) ||
    !samePoint(layout.sightlineTargets.led_center, [0, 5.85, -34.26]) ||
    !layout.seats.every((row, index) => {
      const seat = seatsByInstance[index];
      const kind = seat.category === 'STANDARD' ? 'grandstand' : 'floor';
      return row.id === seat.id && row.layoutIndex === index &&
        row.sectionId === seat.sectionId && row.blockId === seat.blockId &&
        row.row === seat.row && row.number === seat.number && row.category === seat.category &&
        row.seatType === kind && row.instanceId === instances[kind]++ &&
        samePoint(row.position, seat.position) && samePoint(row.eyePosition, seat.eyePosition) &&
        equals(row.eyeHeight, seat.eyeHeight) && equals(row.rotationY, seat.rotationY);
    })
  ) throw new LayoutMismatch('Dữ liệu ghế 3D không khớp sơ đồ đặt vé.');
  const validBounds = ({ min, max }: AssetBounds) =>
    min.length === 3 && max.length === 3 && min.every((v, axis) =>
      Number.isFinite(v) && Number.isFinite(max[axis]) && v <= max[axis]);
  const expected = new Map(seatsByInstance.map(seat => [seat.blockId, seat.sectionId]));
  const sections = new Set(expected.values());
  if (
    layout.blocks.length !== expected.size || layout.sections.length !== sections.size ||
    new Set(layout.blocks.map(b => b.id)).size !== expected.size ||
    new Set(layout.sections.map(s => s.id)).size !== sections.size ||
    layout.blocks.some(b => expected.get(b.id) !== b.sectionId || !validBounds(b.bounds)) ||
    layout.sections.some(s => !sections.has(s.id) || !validBounds(s.bounds))
  ) throw new LayoutMismatch('Khu vực hoặc block của mô hình 3D không khớp.');
  return layout;
}
