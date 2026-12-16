import { effectiveQuality, useGraphics } from './graphicsQuality';

export function GraphicsControl({
  vietnamese = false,
}: { vietnamese?: boolean } = {}) {
  const preference = useGraphics((state) => state.preference);
  const quality = useGraphics(effectiveQuality);
  const change = useGraphics((state) => state.setPreference);
  return (
    <label className="graphics-setting">
      <span>{vietnamese ? 'Đồ họa' : 'Graphics'}</span>
      <select
        aria-label={vietnamese ? 'Chất lượng đồ họa' : 'Graphics quality'}
        value={preference}
        onChange={(event) => {
          const value = event.target.value;
          if (
            value === 'AUTO' ||
            value === 'LOW' ||
            value === 'MEDIUM' ||
            value === 'HIGH'
          )
            change(value);
        }}
      >
        <option value="AUTO">
          {vietnamese
            ? `Tự động (${quality === 'LOW' ? 'thấp' : quality === 'HIGH' ? 'cao' : 'vừa'})`
            : `Auto (${quality.toLowerCase()})`}
        </option>
        <option value="LOW">{vietnamese ? 'Thấp' : 'Low'}</option>
        <option value="MEDIUM">{vietnamese ? 'Vừa' : 'Medium'}</option>
        <option value="HIGH">{vietnamese ? 'Cao' : 'High'}</option>
      </select>
    </label>
  );
}
