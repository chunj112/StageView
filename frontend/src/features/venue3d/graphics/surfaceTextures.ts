import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from 'three';

export type Surface = 'concrete' | 'rubber' | 'carpet' | 'fabric';

const description = {
  concrete: {
    repeat: 0.34,
    texture: 19,
    mortar: 12,
    roughness: 216,
    relief: 0.07,
  },
  rubber: {
    repeat: 0.83,
    texture: 13,
    mortar: 18,
    roughness: 165,
    relief: 0.045,
  },
  carpet: { repeat: 3, texture: 27, mortar: 0, roughness: 230, relief: 0.07 },
  fabric: {
    repeat: 1.3,
    texture: 25,
    mortar: 0,
    roughness: 223,
    relief: 0.085,
  },
};

interface SurfaceMaps {
  map: Texture;
  normalMap: Texture;
  roughnessMap: Texture;
}

const maps = new Map<Surface, SurfaceMaps>();
const side = 128;

function noise(x: number, y: number) {
  let seed = Math.imul(x + 489, 374761393) + Math.imul(y + 761, 668265263);
  seed = Math.imul(seed ^ (seed >>> 13), 1274126177);
  return ((seed ^ (seed >>> 16)) >>> 0) / 4294967295;
}

function makeTexture(data: Uint8Array, repeat: number, color = false) {
  const texture = new DataTexture(data, side, side);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  if (color) texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function getSurfaceMaps(surface: Surface) {
  const cached = maps.get(surface);
  if (cached) return cached;
  const style = description[surface];
  const diffuse = new Uint8Array(side * side * 4);
  const normals = new Uint8Array(diffuse.length);
  const roughness = new Uint8Array(diffuse.length);
  const fabric = surface === 'carpet' || surface === 'fabric';
  const field = (x: number, y: number) => {
    const a = (x + side) % side;
    const b = (y + side) % side;
    const weave = fabric
      ? Math.cos((a * Math.PI) / 2) * Math.cos((b * Math.PI) / 2) * 0.25
      : 0;
    return noise(a, b) - 0.5 + weave;
  };
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const pixel = (y * side + x) * 4;
      const grain = field(x, y);
      const seam =
        x === 0 || y === 0 || (surface === 'rubber' && y === 64)
          ? style.mortar
          : 0;
      const value = 207 + grain * style.texture - seam;
      const dx = (field(x - 1, y) - field(x + 1, y)) * style.relief;
      const dy = (field(x, y - 1) - field(x, y + 1)) * style.relief;
      const normalLength = Math.hypot(dx, dy, 1);
      diffuse.set([value, value, value, 255], pixel);
      normals.set(
        [
          128 + (127 * dx) / normalLength,
          128 + (127 * dy) / normalLength,
          128 + 127 / normalLength,
          255,
        ],
        pixel,
      );
      const rough = style.roughness + grain * 18;
      roughness.set([rough, rough, rough, 255], pixel);
    }
  }
  const result = {
    map: makeTexture(diffuse, style.repeat, true),
    normalMap: makeTexture(normals, style.repeat),
    roughnessMap: makeTexture(roughness, style.repeat),
  };
  maps.set(surface, result);
  return result;
}

export function radialShadowTexture() {
  const size = 32;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(
        ((x + 0.5) / size) * 2 - 1,
        ((y + 0.5) / size) * 2 - 1,
      );
      pixels.set(
        [255, 255, 255, 255 * Math.max(0, 1 - r * r) ** 2],
        (y * size + x) * 4,
      );
    }
  }
  const texture = new DataTexture(pixels, size, size);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
