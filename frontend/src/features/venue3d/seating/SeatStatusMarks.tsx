
import { useEffect, useMemo } from 'react';
import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { SeatStatus } from '../../../types/venue';
import type { MapMode } from '../camera/cameraStateMachine';
import { seatsByInstance } from './venueLayout';

const marks = {
  HELD: { color: '#efc791', points: [-.12, -.09, .12, -.09, -.12, .09, .12, .09] },
  SOLD: { color: '#d3deeb', points: [-.13, -.13, .13, .13, -.13, .13, .13, -.13] },
  BLOCKED: { color: '#bccde2', points: [-.12, -.12, .12, -.12, .12, -.12, .12, .12,
    .12, .12, -.12, .12, -.12, .12, -.12, -.12] },
} as const;

export function SeatStatusMarks({ map, availability, matching }: {
  map: MapMode;
  availability?: ReadonlyMap<string, SeatStatus>;
  matching?: ReadonlySet<string>;
}) {
  const symbols = useMemo(() => {
    if (map.mode !== 'SECTION' || !availability) return [];
    const focused = seatsByInstance.filter(seat => seat.sectionId === map.sectionId &&
      (!map.blockId || seat.blockId === map.blockId) && (!matching || matching.has(seat.id)));
    return Object.entries(marks).map(([status, mark]) => {
      const points: number[] = [];
      for (const seat of focused) {
        if (availability.get(seat.id) !== status) continue;
        const [x, y, z] = seat.position;
        for (let i = 0; i < mark.points.length; i += 2)
          points.push(x + mark.points[i], y + 1.01, z + mark.points[i + 1]);
      }
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
      return { geometry, status, color: mark.color };
    });
  }, [map, availability, matching]);
  useEffect(() => () => symbols.forEach(symbol => symbol.geometry.dispose()), [symbols]);
  return symbols.map(({ geometry, status, color }) => (
    <lineSegments key={status} geometry={geometry}>
      <lineBasicMaterial color={color} depthTest={false} toneMapped={false} />
    </lineSegments>
  ));
}
