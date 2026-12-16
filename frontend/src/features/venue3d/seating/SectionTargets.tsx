
import { useEffect, useMemo } from 'react';
import { Box3, BoxGeometry, EdgesGeometry, Vector3 } from 'three';
import type { ApprovedLayout } from '../assets/approvedLayout';
import { seatsByInstance } from './venueLayout';

export type SectionHit = { id: string; sectionId: string; x: number; y: number };
export type BlockTarget = { id: string; sectionId: string; box: Box3 };

const estimated = new Map<string, BlockTarget>();
for (const seat of seatsByInstance) {
  const block = estimated.get(seat.blockId) ??
    { id: seat.blockId, sectionId: seat.sectionId, box: new Box3() };
  block.box.expandByPoint(new Vector3(...seat.position).add(new Vector3(-.28, .06, -.28)));
  block.box.expandByPoint(new Vector3(...seat.position).add(new Vector3(.28, .92, .28)));
  estimated.set(block.id, block);
}

export function blockTargets(layout?: ApprovedLayout) {
  return layout?.blocks.map(({ id, sectionId, bounds }) => ({
    id, sectionId, box: new Box3(new Vector3(...bounds.min), new Vector3(...bounds.max)),
  })) ?? Array.from(estimated.values());
}

export function BlockOutline({ target, active }: { target: BlockTarget; active: boolean }) {
  const center = target.box.getCenter(new Vector3());
  const geometry = useMemo(() => {
    const { x, y, z } = target.box.getSize(new Vector3());
    const box = new BoxGeometry(x + .19, y + .1, z + .19);
    const edges = new EdgesGeometry(box);
    box.dispose();
    return edges;
  }, [target]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <lineSegments geometry={geometry} position={center}>
      <lineBasicMaterial color={active ? '#a697e8' : '#96dbde'} transparent opacity={.85} />
    </lineSegments>
  );
}
