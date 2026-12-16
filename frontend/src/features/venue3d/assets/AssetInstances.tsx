import { useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import { InstancedMesh, Matrix4, Object3D, type Mesh } from 'three';
import type { Position3 } from '../../../types/venue';

export interface AssetPlacement {
  position: Position3;
  rotation: Position3;
}

export function AssetInstances({
  mesh,
  placements,
}: {
  mesh: Mesh;
  placements: AssetPlacement[];
}) {
  const batch = useRef<InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    const instances = batch.current;
    if (!instances) return;
    const transform = new Object3D();
    const matrix = new Matrix4();
    placements.forEach(({ position, rotation }, index) => {
      transform.position.set(...position);
      transform.rotation.set(...rotation);
      transform.updateMatrix();
      instances.setMatrixAt(
        index,
        matrix.multiplyMatrices(transform.matrix, mesh.matrixWorld),
      );
    });
    instances.instanceMatrix.needsUpdate = true;
    instances.computeBoundingBox();
    instances.computeBoundingSphere();
    invalidate();
  }, [mesh, placements, invalidate]);
  return (
    <instancedMesh
      ref={batch}
      name={`Asset ${mesh.name}`}
      args={[mesh.geometry, mesh.material, placements.length]}
    />
  );
}
