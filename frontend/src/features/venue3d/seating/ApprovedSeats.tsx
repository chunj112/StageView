import { useThree } from '@react-three/fiber';
import { useLayoutEffect, useMemo, type RefObject } from 'react';
import type { Group, InstancedMesh } from 'three';
import type { SeatStatus } from '../../../types/venue';
import type { MapMode } from '../camera/cameraStateMachine';
import type { ApprovedLayout, ApprovedSeat } from '../assets/approvedLayout';
import { buildChairBatch, updateChairTint, type ChairBatch } from './approvedSeatBatches';

export const renderedSeatsName = 'Approved rendered seating';

export function ApprovedSeats({
  layout, groups, section, matching, availability, seated, nearBlock, detailedMap, collisionRef,
}: {
  layout: ApprovedLayout;
  groups: Record<string, Group>;
  section: MapMode;
  matching?: ReadonlySet<string>;
  availability?: ReadonlyMap<string, SeatStatus>;
  seated: boolean;
  nearBlock?: string;
  detailedMap: boolean;
  collisionRef: RefObject<InstancedMesh[] | null>;
}) {
  const lowFloor = groups[layout.seatOverviewAssets.floor];
  const lowStand = groups[layout.seatOverviewAssets.grandstand];
  const highFloor = groups[layout.seatAssets.floor];
  const highStand = groups[layout.seatAssets.grandstand];
  const invalidate = useThree(s => s.invalidate);
  const blocks = useMemo(() => {
    const byBlock = new Map<string, ApprovedSeat[]>();
    for (const row of layout.seats) {
      const rows = byBlock.get(row.blockId);
      if (rows) rows.push(row);
      else byBlock.set(row.blockId, [row]);
    }
    return Array.from(byBlock.values());
  }, [layout]);

  const low = useMemo(() => blocks.map(seats =>
    buildChairBatch(seats, seats[0].seatType === 'floor' ? lowFloor : lowStand)
  ), [blocks, lowFloor, lowStand]);
  const detail = useMemo(() => highFloor && highStand ? blocks.map(seats =>
    buildChairBatch(seats, seats[0].seatType === 'floor' ? highFloor : highStand)
  ) : undefined, [blocks, highFloor, highStand]);

  useLayoutEffect(() => {
    collisionRef.current = detail?.flatMap(batch => batch.parts) ?? null;
    return () => {
      collisionRef.current = null;
      detail?.forEach(batch => batch.parts.forEach(part => part.dispose()));
    };
  }, [collisionRef, detail]);

  useLayoutEffect(() => () => {
    low.forEach(batch => batch.parts.forEach(part => part.dispose()));
  }, [low]);

  const visible = useMemo(() => low.map((batch, index) => {
    const { blockId, sectionId } = batch.seats[0];
    const close = seated ? blockId === nearBlock :
      detailedMap && section.mode === 'SECTION' && sectionId === section.sectionId &&
      (!section.blockId || section.blockId === blockId);
    return close ? detail?.[index] ?? batch : batch;
  }), [low, detail, seated, nearBlock, detailedMap, section]);

  useLayoutEffect(() => {
    function color(batch: ChairBatch) {
      batch.seats.forEach((seat, index) => {
        const status = availability?.get(seat.id);
        const outside = section.mode === 'SECTION' && (section.sectionId !== seat.sectionId ||
          (section.blockId && section.blockId !== seat.blockId));
        const tint = seated ? 0 : outside || (matching && !matching.has(seat.id)) ? 1 :
          status === 'HELD' ? 2 : status === 'SOLD' || status === 'BLOCKED' ? 3 : 0;
        updateChairTint(batch, index, tint);
      });
    }
    visible.forEach(color);
    invalidate();
  }, [visible, section, matching, availability, seated, invalidate]);

  return <group name={renderedSeatsName}>
    {visible.flatMap(({ seats, parts }) =>
      parts.map((part, index) => <primitive key={seats[0].blockId + ':' + index} object={part} dispose={null} />))}
  </group>;
}
