import { useEffect, useState } from 'react';
import { Mesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { create } from 'zustand';
import { arenaAssets, arenaAssetUrl, type ArenaAssetId } from './assetManifest';

type AssetStatus = {
  phase: 'idle' | 'loading' | 'ready' | 'fallback';
  percent?: number;
};

export const useAssetStatus = create<
  Partial<Record<ArenaAssetId, AssetStatus>>
>(() => ({}));
const cache = new Map<ArenaAssetId, Promise<Mesh[] | null>>();

function loadAsset(id: ArenaAssetId) {
  const cached = cache.get(id);
  if (cached) return cached;
  const report = (status: AssetStatus) =>
    useAssetStatus.setState({ [id]: status });
  report({ phase: 'loading' });
  const pending = new GLTFLoader()
    .loadAsync(arenaAssetUrl(id), (progress) => {
      if (progress.lengthComputable && progress.total > 0) {
        report({
          phase: 'loading',
          percent: Math.min(
            99,
            Math.floor((progress.loaded * 100) / progress.total),
          ),
        });
      }
    })
    .then((asset) => {
      asset.scene.updateMatrixWorld(true);
      const meshes = arenaAssets[id].expectedMeshes.map((name) =>
        asset.scene.getObjectByName(name),
      );
      if (
        !meshes.every(
          (mesh): mesh is Mesh =>
            mesh instanceof Mesh && !Array.isArray(mesh.material),
        )
      )
        return null;
      return meshes;
    })
    .catch(() => null)
    .then((meshes) => {
      report({ phase: meshes ? 'ready' : 'fallback' });
      return meshes;
    });
  cache.set(id, pending);
  return pending;
}

export function useArenaAsset(id: ArenaAssetId) {
  const [result, setResult] = useState<{
    id: ArenaAssetId;
    meshes: Mesh[] | null;
  } | null>(null);
  useEffect(() => {
    let active = true;
    void loadAsset(id).then((meshes) => {
      if (active) setResult({ id, meshes });
    });
    return () => {
      active = false;
    };
  }, [id]);
  return result?.id === id ? result.meshes : null;
}
