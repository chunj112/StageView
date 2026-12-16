import { useThree } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { InstancedMesh, Object3D, Shape, Vector3 } from 'three';
import { SurfaceMaterial } from '../graphics/SurfaceMaterial';
import type { Surface } from '../graphics/surfaceTextures';
import type { Position3 } from '../../../types/venue';

export interface Part {
  position: Position3;
  size: Position3;
  rotation?: Position3;
}

export function beam(from: Position3, to: Position3, radius: number): Part {
  const start = new Vector3(...from);
  const end = new Vector3(...to);
  const vector = end.clone().sub(start);
  const transform = new Object3D();
  transform.quaternion.setFromUnitVectors(
    new Vector3(0, 1, 0),
    vector.clone().normalize(),
  );
  return {
    position: start.lerp(end, 0.5).toArray(),
    size: [radius, vector.length(), radius],
    rotation: [
      transform.rotation.x,
      transform.rotation.y,
      transform.rotation.z,
    ],
  };
}

export function Parts({
  parts,
  color,
  round = false,
  emissive = false,
  metalness = 0,
  surface,
  roughness = 0.68,
  castShadow = false,
  receiveShadow = false,
}: {
  parts: Part[];
  color: string;
  round?: boolean;
  emissive?: boolean;
  metalness?: number;
  surface?: Surface;
  roughness?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const mesh = useRef<InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);

  useLayoutEffect(() => {
    const instances = mesh.current;
    if (!instances) return;
    const transform = new Object3D();
    parts.forEach(({ position, size, rotation }, index) => {
      transform.position.set(...position);
      transform.scale.set(...size);
      transform.rotation.set(...(rotation ?? [0, 0, 0]));
      transform.updateMatrix();
      instances.setMatrixAt(index, transform.matrix);
    });
    instances.instanceMatrix.needsUpdate = true;
    instances.computeBoundingBox();
    instances.computeBoundingSphere();
    invalidate();
  }, [parts, invalidate]);

  return (
    <instancedMesh
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      ref={mesh}
      args={[undefined, undefined, parts.length]}
    >
      {round ? <cylinderGeometry args={[1, 1, 1, 6]} /> : <boxGeometry />}
      {emissive ? (
        <meshBasicMaterial color={color} toneMapped={false} />
      ) : (
        <SurfaceMaterial
          color={color}
          surface={surface}
          roughness={roughness}
          metalness={metalness}
        />
      )}
    </instancedMesh>
  );
}

export function roundedRectangle(
  width: number,
  length: number,
  radius: number,
) {
  const x = width / 2;
  const z = length / 2;
  const path = new Shape();
  path.moveTo(-x + radius, -z);
  path.lineTo(x - radius, -z);
  path.absarc(x - radius, -z + radius, radius, -Math.PI / 2, 0, false);
  path.lineTo(x, z - radius);
  path.absarc(x - radius, z - radius, radius, 0, Math.PI / 2, false);
  path.lineTo(-x + radius, z);
  path.absarc(-x + radius, z - radius, radius, Math.PI / 2, Math.PI, false);
  path.lineTo(-x, -z + radius);
  path.absarc(-x + radius, -z + radius, radius, Math.PI, Math.PI * 1.5, false);
  path.closePath();
  return path;
}

export function RoundedSlab({
  position,
  width,
  length,
  radius,
  depth,
  color,
  surface,
  castShadow = false,
  receiveShadow = false,
  emissive = false,
}: {
  position: Position3;
  width: number;
  length: number;
  radius: number;
  depth: number;
  color: string;
  surface?: Surface;
  castShadow?: boolean;
  receiveShadow?: boolean;
  emissive?: boolean;
}) {
  const path = useMemo(
    () => roundedRectangle(width, length, radius),
    [width, length, radius],
  );
  const options = useMemo(
    () => ({ depth, bevelEnabled: false, curveSegments: 10 }),
    [depth],
  );
  return (
    <mesh
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      position={position}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <extrudeGeometry args={[path, options]} />
      {emissive ? (
        <meshBasicMaterial color={color} toneMapped={false} />
      ) : (
        <SurfaceMaterial color={color} surface={surface} roughness={0.76} />
      )}
    </mesh>
  );
}
