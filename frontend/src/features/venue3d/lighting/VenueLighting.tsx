import { useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import type { DirectionalLight } from 'three';
import { venueConfig } from '../../../config/venueConfig';
import { useQualityProfile } from '../graphics/graphicsQuality';

const { centerZ, width } = venueConfig.stage;

export function VenueLighting() {
  const shadow = useQualityProfile().shadow;
  const key = useRef<DirectionalLight>(null);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    const light = key.current;
    if (!light) return;
    light.shadow.map?.dispose();
    light.shadow.map = null;
    light.shadow.needsUpdate = Boolean(shadow);
    invalidate();
  }, [invalidate, shadow]);

  return (
    <>
      <ambientLight color="#d6d9ea" intensity={0.24} />
      <hemisphereLight args={['#dce6f5', '#44404e', 1.33]} />
      <directionalLight
        ref={key}
        position={[-24, 48, -13]}
        color="#fff2df"
        intensity={2.85}
        castShadow={Boolean(shadow)}
        shadow-mapSize={[shadow || 256, shadow || 256]}
        shadow-camera-left={-37}
        shadow-camera-right={37}
        shadow-camera-top={48}
        shadow-camera-bottom={-38}
        shadow-camera-near={0.5}
        shadow-camera-far={105}
        shadow-normalBias={0.035}
        shadow-bias={-0.00016}
        shadow-radius={2.2}
        shadow-autoUpdate={false}
      />
      <directionalLight
        position={[34, 25, 21]}
        color="#b4c7ee"
        intensity={1.48}
      />
      <pointLight
        position={[-width * 0.29, 6.8, centerZ + 4.8]}
        color="#b482ff"
        intensity={260}
        distance={23}
      />
      <pointLight
        position={[width * 0.29, 7.2, centerZ + 4.8]}
        color="#42daff"
        intensity={195}
        distance={23}
      />
    </>
  );
}
