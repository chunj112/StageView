import type { SeatStatus } from '../../../types/venue';
import { useThree } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { BufferGeometry, Color, InstancedMesh, Object3D } from 'three';
import { seatCategoryColors } from '../../../config/venueConfig';
import { SurfaceMaterial } from '../graphics/SurfaceMaterial';
import { createSeatFrame, createUpholstery } from './SeatGeometry';
import { seatsByInstance } from './venueLayout';

function SeatPart({
  makeGeometry,
  colored = false,
  matching,
  availability,
}: {
  makeGeometry: () => BufferGeometry;
  colored?: boolean;
  matching?: ReadonlySet<string>;
  availability?: ReadonlyMap<string, SeatStatus>;
}) {
  const mesh = useRef<InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  const geometry = useMemo(() => makeGeometry(), [makeGeometry]);

  useLayoutEffect(() => {
    const instances = mesh.current;
    if (!instances) return;
    const transform = new Object3D();
    seatsByInstance.forEach(({ position, rotationY }, index) => {
      transform.position.set(...position);
      transform.rotation.y = rotationY;
      transform.updateMatrix();
      instances.setMatrixAt(index, transform.matrix);
    });
    instances.instanceMatrix.needsUpdate = true;
    instances.computeBoundingBox();
    instances.computeBoundingSphere();
    invalidate();
    return () => geometry.dispose();
  }, [geometry, invalidate]);

  useLayoutEffect(() => {
    const instances = mesh.current;
    if (!colored || !instances) return;
    const color = new Color();
    seatsByInstance.forEach(({ id, category }, index) => {
      const status = availability?.get(id);
      color.set(
        status === 'HELD'
          ? '#c08541'
          : status === 'BLOCKED' || status === 'SOLD'
            ? '#657088'
            : seatCategoryColors[category],
      );
      if (matching && !matching.has(id)) color.multiplyScalar(0.24);
      instances.setColorAt(index, color);
    });
    if (instances.instanceColor) instances.instanceColor.needsUpdate = true;
    invalidate();
  }, [colored, matching, availability, invalidate]);

  return (
    <instancedMesh
      ref={mesh}
      name={colored ? 'Seat upholstery' : 'Seat frames'}
      args={[geometry, undefined, seatsByInstance.length]}
    >
      <SurfaceMaterial
        color={colored ? '#ffffff' : '#303741'}
        surface={colored ? 'fabric' : undefined}
        roughness={colored ? 0.84 : 0.5}
        metalness={colored ? 0 : 0.42}
      />
    </instancedMesh>
  );
}

export function SeatInstances({
  matching,
  availability,
}: {
  matching?: ReadonlySet<string>;
  availability?: ReadonlyMap<string, SeatStatus>;
}) {
  return (
    <>
      <SeatPart
        makeGeometry={createUpholstery}
        colored
        matching={matching}
        availability={availability}
      />
      <SeatPart makeGeometry={createSeatFrame} />
    </>
  );
}
