import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { arenaAssets, arenaAssetUrl } from './assetManifest';

describe('local arena assets', () => {
  it('resolves the model under a non-root app base', () => {
    expect(arenaAssetUrl('lineArray', '/stageview')).toBe(
      '/stageview/models/equipment/line-array.glb',
    );
  });
  it('ships a valid binary glTF with the declared mesh names and an embedded geometry buffer', () => {
    const asset = arenaAssets.lineArray;
    const bytes = readFileSync(resolve('public', asset.file));
    expect(bytes.toString('ascii', 0, 4)).toBe('glTF');
    expect(bytes.readUInt32LE(4)).toBe(2);
    expect(bytes.readUInt32LE(8)).toBe(bytes.length);
    const jsonLength = bytes.readUInt32LE(12);
    expect(bytes.toString('ascii', 16, 20)).toBe('JSON');
    const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength));
    expect(gltf.nodes.map(({ name }: { name: string }) => name)).toEqual(
      expect.arrayContaining([...asset.expectedMeshes]),
    );
    expect(gltf.meshes).toHaveLength(asset.expectedMeshes.length);
    expect(gltf.buffers[0].uri).toBeUndefined();
    expect(gltf.buffers[0].byteLength).toBeGreaterThan(1000);
  });
});
