import { BoxGeometry, ExtrudeGeometry, Shape } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { venueConfig } from '../../../config/venueConfig';

const { width, depth, height, cushionY } = venueConfig.seating.seat;

function chamferedPanel(
  width: number,
  height: number,
  thickness: number,
  corner: number,
  camber: number,
) {
  const x = width / 2;
  const y = height / 2;
  const outline = new Shape();
  outline.moveTo(-x + corner, -y);
  outline.lineTo(x - corner, -y);
  outline.quadraticCurveTo(x, -y, x, -y + corner);
  outline.lineTo(x, y - corner);
  outline.quadraticCurveTo(x, y, x - corner, y);
  outline.lineTo(-x + corner, y);
  outline.quadraticCurveTo(-x, y, -x, y - corner);
  outline.lineTo(-x, -y + corner);
  outline.quadraticCurveTo(-x, -y, -x + corner, -y);
  const panel = new ExtrudeGeometry(outline, {
    depth: thickness,
    curveSegments: 2,
    bevelEnabled: false,
  });
  const positions = panel.attributes.position;
  for (let vertex = 0; vertex < positions.count; vertex++) {
    const sx = positions.getX(vertex) / x;
    const sy = positions.getY(vertex) / y;
    const face = positions.getZ(vertex) / thickness;
    positions.setX(vertex, sx * x * (0.97 - 0.032 * face + 0.025 * sy));
    positions.setZ(
      vertex,
      positions.getZ(vertex) - thickness / 2 + camber * sx * sx,
    );
  }
  panel.computeVertexNormals();
  return panel;
}

export function createUpholstery() {
  const cushion = chamferedPanel(
    width - 0.115,
    depth - 0.065,
    0.105,
    0.067,
    0.011,
  )
    .rotateX(-Math.PI / 2)
    .translate(0, cushionY, -0.026);
  const back = chamferedPanel(
    width - 0.1,
    height - cushionY + 0.05,
    0.084,
    0.079,
    -0.047,
  )
    .rotateX(0.1)
    .translate(0, (height + cushionY - 0.05) / 2, 0.2);
  const upholstery = mergeGeometries([cushion, back]);
  cushion.dispose();
  back.dispose();
  return upholstery;
}

export function createSeatFrame() {
  const parts = [-1, 1].flatMap((side) => {
    const x = (side * (width - 0.067)) / 2;
    return [
      new BoxGeometry(0.055, 0.65, 0.065).translate(x, 0.325, 0.1),
      new BoxGeometry(0.066, 0.053, 0.365)
        .rotateX(-0.07)
        .translate(x, 0.65, -0.015),
      new BoxGeometry(0.057, 0.47, 0.055)
        .rotateX(0.095)
        .translate(x, 0.235, -0.17),
    ];
  });
  const frame = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return frame;
}
