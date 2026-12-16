
import { useEffect, useMemo, useState } from 'react';
import { Material, Mesh, Texture, type Group } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  layoutVersion, LayoutMismatch, validateApprovedLayout, type ApprovedLayout,
} from './approvedLayout';

const base = import.meta.env.BASE_URL + 'models/stageview-3d06/';
const core = ['arena', 'floor', 'grandstands', 'railings', 'stage'];
const deferred = ['audio', 'truss', 'lighting-equipment', 'foh'];
const ceiling = ['roof', 'interior'];
type Manifest = {
  assetVersion: string;
  layoutVersion: string;
  layoutPath: string;
  assets: { id: string; path: string }[];
};
type Model = { layout: ApprovedLayout; groups: Record<string, Group> };
type Result = {
  model?: Model;
  phase: 'loading' | 'ready' | 'fallback' | 'mismatch';
  pending?: boolean;
  progress?: string;
};

function dispose(scene: Group) {
  const geometries = new Set<Mesh['geometry']>();
  const materials = new Set<Material>();
  const textures = new Set<Texture>();
  const images = new Set<ImageBitmap>();
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    geometries.add(object.geometry);
    for (const material of [object.material].flat()) materials.add(material);
  });
  for (const material of materials)
    for (const value of Object.values(material))
      if (value instanceof Texture) textures.add(value);
  for (const texture of textures) {
    if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap)
      images.add(texture.image);
    texture.dispose();
  }
  for (const image of images) image.close();
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
}

function makeCache() {
  const abort = new AbortController();
  const loader = new GLTFLoader();
  const assets = new Map<string, Promise<Group>>();
  const downloads = new Map<string, Promise<ArrayBuffer>>();
  const resolved = new Map<string, Group>();
  const loaded = new Set<Group>();
  let release: ReturnType<typeof setTimeout> | undefined;
  let contract: Promise<{ layout: ApprovedLayout; entries: Map<string, string> }> | undefined;

  function url(path: string) {
    if (!/^[a-z0-9][a-z0-9.-]+\.(json|glb)$/.test(path))
      throw new LayoutMismatch('Đường dẫn asset không hợp lệ.');
    return base + path;
  }
  async function read<T>(path: string, decode: (response: Response) => Promise<T>) {
    const response = await fetch(url(path), { signal: abort.signal });
    if (!response.ok) throw new Error('Asset request failed: ' + path);
    return decode(response);
  }
  function metadata() {
    return contract ??= (async () => {
      const manifest = await read<Manifest>('asset-manifest.json', (r) => r.json());
      if (manifest.layoutVersion !== layoutVersion || manifest.assetVersion !== '3D.06-v1')
        throw new LayoutMismatch('Phiên bản mô hình 3D không khớp sơ đồ đặt vé.');
      const layout = validateApprovedLayout(await read<ApprovedLayout>(manifest.layoutPath, (r) => r.json()));
      const entries = new Map(manifest.assets.map((asset) => [asset.id, asset.path]));
      const required = [...core, ...deferred, ...ceiling, ...Object.values(layout.seatAssets), ...Object.values(layout.seatOverviewAssets)];
      if (new Set(required).size !== 15 || entries.size !== 15 ||
          required.some((id) => entries.get(id) !== id + '.glb'))
        throw new LayoutMismatch('Manifest 3D thiếu nhóm tài nguyên đã duyệt.');
      return { layout, entries };
    })();
  }
  function download(id: string, path: string) {
    const prior = downloads.get(id);
    if (prior) return prior;
    const pending = read(path, response => response.arrayBuffer());
    downloads.set(id, pending);
    return pending;
  }
  function group(id: string, path: string) {
    const prior = assets.get(id);
    if (prior) return prior;
    const pending = (async () => {
      const bytes = await download(id, path);
      downloads.delete(id);
      const { scene } = await loader.parseAsync(bytes, base);
      if (abort.signal.aborted) {
        dispose(scene);
        throw new Error('Arena released');
      }
      scene.updateMatrixWorld(true);
      loaded.add(scene);
      resolved.set(id, scene);
      return scene;
    })();
    assets.set(id, pending);
    return pending;
  }
  return {
    metadata, group, peek: (id: string) => resolved.get(id),
    prefetch: (id: string, path: string) => {
      if (!assets.has(id)) void download(id, path).catch(() => undefined);
    },
    acquire: () => {
      clearTimeout(release);
      return () => {
        release = setTimeout(() => {
          abort.abort();
          for (const scene of loaded) dispose(scene);
          loaded.clear();
          assets.clear();
          downloads.clear();
          resolved.clear();
        }, 0);
      };
    },
  };
}

export function useApprovedArena(enabled: boolean, needDetail: boolean, interior: boolean, preloadInterior: boolean, approachingSection: boolean, attempt: number, onInteriorPrepared: (room: Group) => void) {
  const cache = useMemo(() => {
    // A retry gets its own request and resource lifetime.
    return { lifetime: attempt, cache: makeCache() };
  }, [attempt]).cache;
  const requestKey = [needDetail, interior, preloadInterior].join(':');
  const [result, setResult] = useState<{ owner: typeof cache; request: string; value: Result }>();
  useEffect(() => cache.acquire(), [cache]);
  useEffect(() => {
    if (!enabled || !approachingSection) return;
    void cache.metadata().then(({ layout, entries }) => {
      for (const id of [...ceiling, ...Object.values(layout.seatAssets)])
        cache.prefetch(id, entries.get(id)!);
    }).catch(() => undefined);
  }, [cache, enabled, approachingSection]);

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    const report = (value: Result) => {
      if (current) setResult({ owner: cache, request: requestKey, value });
    };
    void cache.metadata().then(async ({ layout, entries }) => {
      const chairs = Object.values(layout.seatOverviewAssets);
      const detail = needDetail ? Object.values(layout.seatAssets) : [];
      const later = [...deferred, ...detail, ...(interior ? ceiling : [])];
      const required = [...core, ...chairs, ...later];
      const groups: Record<string, Group> = {};
      let loaded = 0;
      const batch = (ids: string[]) => Promise.all(ids.map(async (id) => {
        const cached = cache.peek(id);
        groups[id] = cached ?? await cache.group(id, entries.get(id)!);
        loaded++;
        if (current && !cached) setResult(previous => ({
          owner: cache, request: requestKey,
          value: {
            ...(previous?.owner === cache ? previous.value : { phase: 'loading' }),
            pending: true, progress: loaded + '/' + required.length,
          },
        }));
      }));
      if (preloadInterior && !interior)
        for (const id of ceiling) void cache.group(id, entries.get(id)!).then(room => {
          if (current) onInteriorPrepared(room);
        }).catch(() => undefined);
      await batch([...core, ...chairs]);
      if (current) setResult((previous) => previous?.owner === cache && previous.value.model
        ? previous
        : { owner: cache, request: requestKey, value: {
          phase: 'ready', model: { layout, groups: { ...groups } }, pending: true,
        } });
      await batch(later);
      // Keep LOD0 available for geometric tests after returning to the overview.
      for (const id of Object.values(layout.seatAssets)) {
        const chair = cache.peek(id);
        if (chair) groups[id] = chair;
      }
      report({ phase: 'ready', model: { layout, groups }, pending: false });
    }).catch((error: unknown) => report({
      phase: error instanceof LayoutMismatch ? 'mismatch' : 'fallback',
    }));
    return () => { current = false; };
  }, [cache, enabled, needDetail, interior, preloadInterior, requestKey, onInteriorPrepared]);

  return useMemo<Result>(() => {
    if (result?.owner !== cache) return { phase: 'loading' };
    return result.request === requestKey ? result.value : { ...result.value, pending: true };
  }, [cache, requestKey, result]);
}
