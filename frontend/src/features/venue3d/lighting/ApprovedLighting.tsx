
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { Object3D, type DirectionalLight } from 'three';
import type { Position3 } from '../../../types/venue';

const spots = [
  { position: [0, 9.8, -22.7], target: [0, 2.2, -28.1], color: '#fff2de', power: 315, angle: .332 },
  { position: [-8.25, 9.4, -26.4], target: [-5.5, 2.2, -32.2], color: '#89b4ff', power: 165, angle: .279 },
  { position: [8.25, 9.4, -26.4], target: [5.8, 2.2, -32.4], color: '#b092f1', power: 150, angle: .271 },
] satisfies { position: Position3; target: Position3; color: string; power: number; angle: number }[];

export function ApprovedLighting({ seated, quality }: { seated: boolean; quality: 'LOW' | 'MEDIUM' | 'HIGH' }) {
  const key = useRef<DirectionalLight>(null);
  const invalidate = useThree(s => s.invalidate);
  const dynamicShadow = seated && quality === 'HIGH';
  const targets = useMemo(() => spots.map(spec => {
    const target = new Object3D();
    target.position.set(...spec.target);
    return target;
  }), []);
  useLayoutEffect(() => {
    if (key.current) key.current.shadow.needsUpdate = dynamicShadow;
    invalidate();
  }, [dynamicShadow, invalidate]);
  return <>
    <hemisphereLight args={['#e8eeff', '#929199', seated ? .95 : 1.5]} />
    <directionalLight
      ref={key}
      position={seated ? [-10, 14, -11] : [-15, 21, 13]}
      color="#f8f4ee"
      intensity={seated ? 1.25 : 2.05}
      castShadow={dynamicShadow}
      shadow-mapSize={[1024, 1024]}
      shadow-camera-left={-16}
      shadow-camera-right={16}
      shadow-camera-top={19}
      shadow-camera-bottom={-19}
      shadow-normalBias={.025}
      shadow-autoUpdate={false}
    />
    {seated && spots.slice(0, quality === 'LOW' ? 1 : 3).map((spot, index) =>
      <group key={spot.color}>
        <primitive object={targets[index]} />
        <spotLight position={spot.position} target={targets[index]} color={spot.color}
          intensity={spot.power} angle={spot.angle} penumbra={.6} distance={30} />
      </group>
    )}
  </>;
}
