import { useLayoutEffect, useRef } from 'react';
import type { MeshStandardMaterial } from 'three';
import { effectiveQuality, useGraphics } from './graphicsQuality';
import { getSurfaceMaps, type Surface } from './surfaceTextures';

export function SurfaceMaterial({
  color,
  surface,
  roughness = 0.83,
  metalness = 0,
}: {
  color: string;
  surface?: Surface;
  roughness?: number;
  metalness?: number;
}) {
  const material = useRef<MeshStandardMaterial>(null);
  const preset = useGraphics(effectiveQuality);
  const maps =
    surface && preset !== 'LOW' ? getSurfaceMaps(surface) : undefined;
  useLayoutEffect(() => {
    if (material.current) material.current.needsUpdate = true;
  }, [preset, surface]);
  return (
    <meshStandardMaterial
      ref={material}
      color={color}
      roughness={roughness}
      metalness={metalness}
      map={maps?.map ?? null}
      normalMap={preset === 'HIGH' ? (maps?.normalMap ?? null) : null}
      roughnessMap={maps?.roughnessMap ?? null}
    />
  );
}
