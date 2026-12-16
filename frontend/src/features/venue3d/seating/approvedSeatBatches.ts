
import { Color, InstancedMesh, Matrix4, Mesh, Vector3, type Group } from 'three';
import type { ApprovedSeat } from '../assets/approvedLayout';

export type ChairBatch = { seats: ApprovedSeat[]; parts: InstancedMesh[]; colors: Uint8Array };

export function buildChairBatch(seats: ApprovedSeat[], prototype: Group): ChairBatch {
  const parts: InstancedMesh[] = [];
  const ids = seats.map(seat => seat.id);
  const matrix = new Matrix4();
  const position = new Vector3();
  prototype.traverse(model => {
    if (!(model instanceof Mesh)) return;
    const part = new InstancedMesh(model.geometry, model.material, seats.length);
    part.name = 'Approved seats | ' + seats[0].blockId;
    part.userData = { seatIds: ids, blockId: seats[0].blockId };
    seats.forEach((seat, index) => {
      matrix.makeRotationY(seat.rotationY)
        .setPosition(position.fromArray(seat.position)).multiply(model.matrixWorld);
      part.setMatrixAt(index, matrix);
    });
    part.instanceMatrix.needsUpdate = true;
    part.setColorAt(0, tints[0]);
    part.computeBoundingBox();
    part.computeBoundingSphere();
    parts.push(part);
  });
  return { seats, parts, colors: new Uint8Array(seats.length) };
}

const tints = ['#ffffff', '#ffffff', '#e1bb83', '#8498a6'].map((value, index) =>
  new Color(value).multiplyScalar(index === 1 ? .32 : index === 3 ? .63 : 1));

export function updateChairTint(batch: ChairBatch, index: number, value: number) {
  if (batch.colors[index] === value) return;
  batch.colors[index] = value;
  for (const part of batch.parts) {
    part.setColorAt(index, tints[value]);
    part.instanceColor?.addUpdateRange(index * 3, 3);
    if (part.instanceColor) part.instanceColor.needsUpdate = true;
  }
}
