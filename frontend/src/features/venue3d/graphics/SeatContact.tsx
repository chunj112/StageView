import { useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import { InstancedMesh, Object3D } from 'three';
import { seatsByInstance } from '../seating/venueLayout';
import { useQualityProfile } from './graphicsQuality';
import { radialShadowTexture } from './surfaceTextures';

const contactMap = radialShadowTexture();

export function SeatContact() {
  const enabled = useQualityProfile().contact;
  return enabled ? <ContactBatch /> : null;
}

function ContactBatch() {
  const batch = useRef<InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);

  useLayoutEffect(() => {
    const instances = batch.current;
    if (!instances) return;
    const transform = new Object3D();
    transform.rotation.x = -Math.PI / 2;
    transform.scale.set(0.99, 0.94, 1);
    seatsByInstance.forEach(({ position: [x, y, z] }, index) => {
      transform.position.set(x, y + 0.021, z);
      transform.updateMatrix();
      instances.setMatrixAt(index, transform.matrix);
    });
    instances.instanceMatrix.needsUpdate = true;
    instances.computeBoundingSphere();
    invalidate();
  }, [invalidate]);
  return (
    <instancedMesh
      ref={batch}
      name="Seat contact occlusion"
      args={[undefined, undefined, seatsByInstance.length]}
    >
      <planeGeometry />
      <meshBasicMaterial
        map={contactMap}
        color="#0e1020"
        transparent
        opacity={0.52}
        depthWrite={false}
        toneMapped={false}
      />
    </instancedMesh>
  );
}
