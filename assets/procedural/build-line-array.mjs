import { mkdir, writeFile } from 'node:fs/promises';
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
} from '../../frontend/node_modules/three/build/three.module.js';
import { GLTFExporter } from '../../frontend/node_modules/three/examples/jsm/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from '../../frontend/node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../../frontend/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';

// GLTFExporter uses FileReader to assemble the final binary in browsers.
globalThis.FileReader = class BinaryFileReader {
  result = null;
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
};

const material = (name, color, roughness, metalness) =>
  new MeshStandardMaterial({ name, color, roughness, metalness });
const black = material('Textured black speaker cabinet', '#20242b', 0.82, 0.12);
const perforation = material('Powder-coated grille', '#3a424d', 0.62, 0.38);
const steel = material('Rigging hardware', '#717c89', 0.43, 0.64);
const arenaAsset = new Group();
arenaAsset.name = 'StageView line-array module';

function addPart(name, geometries, surface) {
  const parts = geometries.map((geometry) =>
    geometry.index ? geometry.toNonIndexed() : geometry,
  );
  const geometry = mergeGeometries(parts);
  const mesh = new Mesh(geometry, surface);
  mesh.name = name;
  arenaAsset.add(mesh);
}

const front = 0.417;
const cabinet = new RoundedBoxGeometry(0.95, 0.49, 0.82, 1, 0.047);
const positions = cabinet.attributes.position;
for (let index = 0; index < positions.count; index++) {
  const fraction = (positions.getZ(index) + 0.41) / 0.82;
  positions.setY(index, positions.getY(index) * (0.69 + 0.31 * fraction));
}
cabinet.computeVertexNormals();
addPart('Cabinet', [cabinet], black);

const grille = new RoundedBoxGeometry(0.886, 0.421, 0.036, 1, 0.015).translate(
  0,
  0,
  front,
);
const ports = [-0.279, 0.279].map((x) =>
  new CylinderGeometry(0.153, 0.153, 0.013, 16)
    .rotateX(Math.PI / 2)
    .translate(x, 0, front + 0.022),
);
addPart('Grille', [grille, ...ports], perforation);

const fittings = [
  new BoxGeometry(0.12, 0.066, 0.02).translate(0, -0.152, front + 0.022),
];
for (const side of [-1, 1]) {
  fittings.push(
    new BoxGeometry(0.025, 0.15, 0.36).translate(side * 0.477, 0.018, -0.03),
  );
  for (const z of [-0.21, 0.125]) {
    fittings.push(
      new CylinderGeometry(0.025, 0.025, 0.025, 8)
        .rotateZ(Math.PI / 2)
        .translate(side * 0.494, 0.067, z),
    );
  }
}
addPart('Hardware', fittings, steel);
const exporter = new GLTFExporter();
const result = await exporter.parseAsync(arenaAsset, {
  binary: true,
  onlyVisible: true,
});
if (!(result instanceof ArrayBuffer)) throw new Error('Expected a binary GLB');
const folder = new URL(
  '../../frontend/public/models/equipment/',
  import.meta.url,
);
await mkdir(folder, { recursive: true });
await writeFile(new URL('line-array.glb', folder), new Uint8Array(result));
console.log(`line-array.glb: ${result.byteLength} bytes`);
