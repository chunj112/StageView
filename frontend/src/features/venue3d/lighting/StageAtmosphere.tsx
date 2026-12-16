import { useMemo } from 'react';
import { AdditiveBlending, DoubleSide, Quaternion, Vector3 } from 'three';
import { venueConfig } from '../../../config/venueConfig';
import { useQualityProfile } from '../graphics/graphicsQuality';

const { stage } = venueConfig;
const vertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;
const beamShader = `
varying vec2 vUv;
uniform vec3 tint;
void main() {
  float fading = smoothstep(0., .3, vUv.y) * pow(vUv.y, .62);
  float bands = .6 + .4 * smoothstep(.07, .22, abs(vUv.x - .5));
  gl_FragColor = vec4(tint, .074 * fading * bands);
}`;
const glowShader = `
varying vec2 vUv;
uniform vec3 tint;
void main() {
  float r = length(vUv * 2. - 1.);
  gl_FragColor = vec4(tint, .24 * pow(max(0., 1. - r), 3.5));
}`;

const beams = [-2, -1, 0, 1, 2].map((index) => {
  const top = new Vector3(
    index * 4.5,
    stage.fixtures.y - 0.2,
    stage.fixtures.z + 0.28,
  );
  const end = new Vector3(
    index * 2.5 + 1.4,
    stage.elevation + 0.2,
    stage.centerZ + 7.6 + Math.abs(index) * 0.38,
  );
  const direction = top.clone().sub(end);
  const rotation = new Quaternion().setFromUnitVectors(
    new Vector3(0, 1, 0),
    direction.clone().normalize(),
  );
  return {
    index,
    top,
    center: top.clone().lerp(end, 0.5),
    height: direction.length(),
    rotation,
  };
});

export function StageAtmosphere() {
  const profile = useQualityProfile();
  const uniforms = useMemo(
    () => [
      { tint: { value: new Vector3(0.62, 0.39, 1) } },
      { tint: { value: new Vector3(0.35, 0.82, 0.95) } },
    ],
    [],
  );
  const active =
    profile.beams === 5
      ? beams
      : profile.beams === 3
        ? beams.filter(({ index }) => index % 2 === 0)
        : [];
  return active.map(({ index, top, center, rotation, height }) => (
    <group key={index}>
      <mesh position={center} quaternion={rotation}>
        <coneGeometry
          args={[1.07 + Math.abs(index) * 0.21, height, 12, 1, true]}
        />
        <shaderMaterial
          vertexShader={vertexShader}
          fragmentShader={beamShader}
          uniforms={uniforms[Math.abs(index) % 2]}
          blending={AdditiveBlending}
          transparent
          depthWrite={false}
          side={DoubleSide}
          toneMapped={false}
        />
      </mesh>
      {profile.glow && (
        <mesh position={[top.x, top.y - 0.02, top.z + 0.055]}>
          <planeGeometry args={[1.9, 1.9]} />
          <shaderMaterial
            vertexShader={vertexShader}
            fragmentShader={glowShader}
            uniforms={uniforms[Math.abs(index) % 2]}
            blending={AdditiveBlending}
            transparent
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}
    </group>
  ));
}
