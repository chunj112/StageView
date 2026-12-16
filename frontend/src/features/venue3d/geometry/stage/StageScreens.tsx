import type { ShaderMaterial } from 'three';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { venueConfig } from '../../../../config/venueConfig';
import { effectiveQuality, useGraphics } from '../../graphics/graphicsQuality';
import { beam, Parts, type Part } from '../primitives';

const { screen } = venueConfig.stage;
const vertex = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;

const fragment = `
varying vec2 vUv;
uniform float progress;
uniform float sideMix;
void main() {
  vec2 uv = vUv;
  vec2 p = (uv - vec2(.5)) * vec2(mix(1.6, 1.0, sideMix), 1.);
  float wave = p.y - .20*sin(p.x*5.3 + progress) - .09*sin(p.x*11. + progress*.65);
  float second = p.y + .18*sin(p.x*5.1 - progress*.55) - .12;
  float stroke = exp(-43.*abs(wave));
  float secondary = exp(-25.*abs(second));
  float veil = exp(-6.*abs(wave));
  vec3 purple = vec3(.59,.24,.98);
  vec3 pink = vec3(.89,.43,.86);
  vec3 aqua = vec3(.13,.80,.95);
  vec3 hue = mix(purple, aqua, smoothstep(-.53,.53,p.x));
  float scan = sin(uv.y*290.) * (1. - smoothstep(.035,.21,fwidth(uv.y)*290.));
  vec3 rgb = vec3(.07,.082,.17) + veil * hue * .53 + stroke * hue * .41 + secondary * pink * .21;
  rgb += vec3(.16,.19,.23)*pow(stroke,.4);
  rgb *= .97 + scan*.022;
  rgb *= smoothstep(0.,.04,min(min(uv.x, 1.-uv.x),min(uv.y, 1.-uv.y))) * .19 + .81;
  gl_FragColor = vec4(rgb,1.);
}`;

function LedScreen({
  x,
  width,
  height,
  yaw = 0,
}: {
  x: number;
  width: number;
  height: number;
  yaw?: number;
}) {
  const enabled = useGraphics(effectiveQuality) === 'HIGH';
  const reduced = useRef(false);
  const shader = useRef<ShaderMaterial>(null);
  const values = useMemo(
    () => ({ progress: { value: 0.8 }, sideMix: { value: x === 0 ? 0 : 1 } }),
    [x],
  );
  const mounts: Part[] = useMemo(
    () =>
      [-1, 1].map((side) =>
        beam(
          [side * (width / 2 - 0.17), -height / 2 - 0.36, -0.2],
          [side * (width / 2 - 0.17), height / 2 + 0.35, -0.2],
          0.062,
        ),
      ),
    [height, width],
  );

  useEffect(() => {
    const setting = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      reduced.current = setting.matches;
    };
    update();
    setting.addEventListener('change', update);
    return () => setting.removeEventListener('change', update);
  }, []);

  useFrame((_, dt) => {
    const progress = shader.current?.uniforms.progress;
    if (enabled && !reduced.current && progress) {
      progress.value =
        (Number(progress.value) + Math.min(dt, 1 / 24) * 0.2) % (Math.PI * 2);
    }
  });

  return (
    <group
      position={[x, screen.bottom + height / 2, screen.z]}
      rotation-y={yaw}
    >
      <mesh>
        <boxGeometry args={[width + 0.31, height + 0.28, screen.depth]} />
        <meshStandardMaterial
          color="#252b3c"
          metalness={0.52}
          roughness={0.55}
        />
      </mesh>
      <mesh position-z={screen.depth / 2 - 0.025}>
        <boxGeometry args={[width + 0.13, height + 0.105, 0.105]} />
        <meshStandardMaterial
          color="#101525"
          metalness={0.34}
          roughness={0.68}
        />
      </mesh>
      <mesh position-z={screen.depth / 2 + 0.036}>
        <planeGeometry args={[width, height]} />
        <shaderMaterial
          ref={shader}
          vertexShader={vertex}
          fragmentShader={fragment}
          uniforms={values}
          toneMapped={false}
        />
      </mesh>
      <Parts parts={mounts} color="#797e8c" round metalness={0.63} />
    </group>
  );
}

export function StageScreens() {
  return (
    <>
      <LedScreen x={0} width={screen.width} height={screen.height} />
      <LedScreen
        x={-screen.sideX}
        width={screen.sideWidth}
        height={screen.sideHeight}
        yaw={screen.sideYaw}
      />
      <LedScreen
        x={screen.sideX}
        width={screen.sideWidth}
        height={screen.sideHeight}
        yaw={-screen.sideYaw}
      />
    </>
  );
}
