import { useAssetStatus } from './useArenaAsset';

export function AssetProgress() {
  const asset = useAssetStatus((state) => state.lineArray);
  if (asset?.phase !== 'loading' && asset?.phase !== 'fallback') return null;
  return (
    <p className="arena-asset-status" role="status">
      {asset.phase === 'fallback'
        ? 'Procedural speaker model active'
        : `Loading stage equipment${asset.percent === undefined ? '…' : ` · ${asset.percent}%`}`}
    </p>
  );
}
