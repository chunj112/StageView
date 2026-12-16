import { useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { venueConfig } from '../../../config/venueConfig';
import { useCameraState } from '../camera/cameraStateMachine';
import { Parts, beam, type Part } from './primitives';

const { venue, stage } = venueConfig;
const { wall } = venue;
const wallZ = (venue.length - wall.inset * 2) / 2;
const wallX = (venue.width - wall.inset * 2) / 2;
const paths: Part[] = [];
const inlays: Part[] = [];
const walkwayLamps: Part[] = [];
const facadeFrames: Part[] = [];
const serviceDoors: Part[] = [];
const sideAisleX = 15.15;
const rearWalkZ = 15.18;

for (const side of [-1, 1]) {
  paths.push({
    position: [side * sideAisleX, 0.006, -0.3],
    size: [1.18, 0.011, 31.7],
  });
  for (const offset of [-0.53, 0.53]) {
    inlays.push({
      position: [side * sideAisleX + offset, 0.014, -0.32],
      size: [0.038, 0.012, 31.35],
    });
  }
  for (let index = 0; index < 12; index++) {
    walkwayLamps.push({
      position: [side * (sideAisleX + 0.5), 0.023, -14.8 + index * 2.68],
      size: [0.105, 0.026, 0.28],
    });
  }
  const backstageX = side * (stage.backstage.width / 2 + 2.15);
  for (let index = 0; index < 3; index++) {
    serviceDoors.push({
      position: [backstageX + side * index * 0.96, 1.17, -wallZ + 0.38],
      size: [0.85, 2.34, 0.095],
    });
  }
  for (let index = 0; index < 8; index++) {
    const x = side * (2.6 + index * 3.05);
    facadeFrames.push({
      position: [x, 8.9, -wallZ + 0.32],
      size: [0.07, 11.8, 0.1],
    });
  }
}
paths.push({ position: [0, 0.006, rearWalkZ], size: [31.9, 0.011, 1.18] });
for (const z of [rearWalkZ - 0.54, rearWalkZ + 0.54]) {
  inlays.push({ position: [0, 0.014, z], size: [31.47, 0.012, 0.041] });
}
for (let index = -6; index <= 6; index++) {
  walkwayLamps.push({
    position: [index * 2.4, 0.023, rearWalkZ + 0.48],
    size: [0.28, 0.026, 0.105],
  });
}
facadeFrames.push(
  { position: [0, 12.6, -wallZ + 0.34], size: [50, 0.32, 0.17] },
  { position: [0, 14.38, -wallZ + 0.34], size: [50, 0.48, 0.17] },
);

function signTexture(label: string, fill: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#abdac8';
    ctx.lineWidth = 2;
    ctx.strokeRect(3, 3, 250, 58);
    ctx.font = 'bold 37px system-ui';
    ctx.fillStyle = '#eaffed';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 35);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function ArenaDetail() {
  const signs = useMemo(
    () => ({
      exit: signTexture('EXIT', '#145845'),
      entrance: signTexture('ENTRANCE', '#263f57'),
    }),
    [],
  );
  useEffect(
    () => () => {
      signs.exit.dispose();
      signs.entrance.dispose();
    },
    [signs],
  );
  return (
    <>
      <Parts parts={paths} color="#6b6c72" surface="concrete" receiveShadow />
      <Parts parts={inlays} color="#8894a6" />
      <Parts parts={walkwayLamps} color="#edf1d4" emissive />
      <Parts parts={facadeFrames} color="#53565d" metalness={0.16} />
      <Parts parts={serviceDoors} color="#35404d" surface="rubber" />
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[
            side * wall.doorOffset,
            wall.doorHeight + 0.35,
            -wallZ + 0.395,
          ]}
        >
          <planeGeometry args={[1.42, 0.355]} />
          <meshBasicMaterial map={signs.exit} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[0, 0.61, wallZ - 0.33]} rotation-y={Math.PI}>
        <planeGeometry args={[2.15, 0.49]} />
        <meshBasicMaterial map={signs.entrance} toneMapped={false} />
      </mesh>
    </>
  );
}

const roofY = venue.height - 1.35;
const backRoofZ = wallZ - 2.25;
const mainSpan = wallX - 1.15;
const roof: Part[] = [];
const truss: Part[] = [];
const houseLamps: Part[] = [];
const upperPanels: Part[] = [];

for (let index = 0; index < 14; index++) {
  const z = -36.5 + index * 5.55;
  roof.push({ position: [0, roofY, z], size: [mainSpan * 2, 0.42, 5.51] });
  truss.push(
    beam([-mainSpan, roofY - 0.36, z], [mainSpan, roofY - 0.36, z], 0.12),
    beam([-mainSpan, roofY - 1.82, z], [mainSpan, roofY - 1.82, z], 0.14),
  );
  for (let bay = 0; bay < 10; bay++) {
    const x = -mainSpan + (2 * mainSpan * bay) / 10;
    const next = -mainSpan + (2 * mainSpan * (bay + 1)) / 10;
    truss.push(beam([x, roofY - 1.82, z], [next, roofY - 0.36, z], 0.053));
  }
  for (const x of [-19, -8, 8, 19]) {
    houseLamps.push({
      position: [x, roofY - 1.97, z],
      size: [2.05, 0.083, 0.2],
    });
  }
}
for (const side of [-1, 1]) {
  upperPanels.push({
    position: [side * (wallX - 0.36), 8.75, 0],
    size: [0.57, 15.5, wallZ * 1.96],
  });
}
upperPanels.push({
  position: [0, 8.74, backRoofZ + 1.62],
  size: [mainSpan * 2, 15.5, 0.72],
});

export function ArenaInterior() {
  const visible = useCameraState((state) => state.view.mode === 'SEAT_VIEW');
  return (
    <group name="Arena interior canopy" visible={visible}>
      <Parts parts={upperPanels} color="#40454f" surface="concrete" />
      <Parts parts={roof} color="#343743" surface="concrete" />
      <Parts parts={truss} color="#747c8b" round metalness={0.55} />
      <Parts parts={houseLamps} color="#acb7d2" emissive />
    </group>
  );
}
