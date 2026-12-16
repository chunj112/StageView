export const arenaAssets = {
  lineArray: {
    file: 'models/equipment/line-array.glb',
    label: 'Line-array modules',
    expectedMeshes: ['Cabinet', 'Grille', 'Hardware'],
  },
} as const;

export type ArenaAssetId = keyof typeof arenaAssets;

export function arenaAssetUrl(
  id: ArenaAssetId,
  base = import.meta.env.BASE_URL,
) {
  return `${base.replace(/\/?$/, '/')}${arenaAssets[id].file}`;
}
