import { AssetProgress } from '../features/venue3d/assets/AssetProgress';
import { Aperture, Layers3 } from 'lucide-react';
import { seatCategoryColors, venueConfig } from '../config/venueConfig';
import { useCameraState } from '../features/venue3d/camera/cameraStateMachine';
import {
  MobileSeatSummary,
  SeatPreviewPanel,
  SeatTooltip,
} from '../features/venue3d/seating/SeatPreviewPanel';
import { sectionById } from '../features/venue3d/seating/demoInventory';
import { PreviewToolbar } from '../features/venue3d/controls/PreviewToolbar';
import { VenueViewport } from '../features/venue3d/scene/VenueViewport';
import {
  seatsByInstance,
  venueLayout,
} from '../features/venue3d/seating/venueLayout';
import { PreviewLayout } from '../layouts/PreviewLayout';
import { usePreviewStore } from '../stores/usePreviewStore';

const { venue } = venueConfig;
const number = new Intl.NumberFormat('en-US');

function DebugPanel() {
  const showDebug = usePreviewStore((state) => state.showDebug);
  const stats = usePreviewStore((state) => state.stats);

  return (
    <aside
      id="preview-debug"
      className="debug-panel"
      aria-label="Debug information"
      hidden={!showDebug}
    >
      <h2>Renderer statistics</h2>
      <dl>
        <div>
          <dt>FPS</dt>
          <dd>{stats ? number.format(stats.fps) : '—'}</dd>
        </div>
        <div>
          <dt>Draw calls</dt>
          <dd>{stats ? number.format(stats.calls) : '—'}</dd>
        </div>
        <div>
          <dt>Triangles</dt>
          <dd>{stats ? number.format(stats.triangles) : '—'}</dd>
        </div>
      </dl>
    </aside>
  );
}

export function DevelopmentPreview() {
  const view = useCameraState((state) => state.view);
  const moving = useCameraState((state) => state.moving);
  const section = useCameraState((state) => state.section);
  return (
    <PreviewLayout>
      <div className="page-heading">
        <h1>Concert 3D Preview</h1>
      </div>
      <div className="preview-workspace">
        <section className="viewport-panel" aria-label="Arena viewport">
          <div className="viewport-stage">
            <VenueViewport />
            <div className="viewport-tag">
              <Aperture size={14} />{' '}
              <span role="status">
                {moving
                  ? 'Moving camera'
                  : view.mode === 'SEAT_VIEW'
                    ? 'Seat view'
                    : view.mode === 'SECTION'
                      ? sectionById.get(view.sectionId)?.name
                      : 'Overview'}
              </span>
            </div>
            <DebugPanel />
            <SeatTooltip />
            <AssetProgress />
          </div>
          <MobileSeatSummary />
          <PreviewToolbar />
        </section>
        <aside className="scene-panel" aria-labelledby="scene-title">
          <h2 id="scene-title">
            <Layers3 size={17} /> Arena capacity
          </h2>
          <p className="capacity">
            <strong>{number.format(seatsByInstance.length)}</strong>
            <span>seats</span>
          </p>
          <p className="arena-dimensions">
            {venue.width} × {venue.length} × {venue.height} m
          </p>
          <dl className="scene-specs">
            {venueLayout.sections.map(({ id, name, seats }) => (
              <div key={id}>
                <dt>
                  <span
                    className="seat-swatch"
                    style={{
                      backgroundColor: seatCategoryColors[seats[0].category],
                    }}
                  />
                  <button
                    type="button"
                    className="text-button"
                    aria-pressed={
                      view.mode === 'SECTION' && view.sectionId === id
                    }
                    onClick={() => section(id)}
                  >
                    {name}
                  </button>
                </dt>
                <dd>{number.format(seats.length)}</dd>
              </div>
            ))}
          </dl>
          <div className="seat-legend">
            <h3>Seat categories</h3>
            <ul>
              {Object.entries(seatCategoryColors).map(([category, color]) => (
                <li key={category}>
                  <span
                    className="seat-swatch"
                    style={{ backgroundColor: color }}
                  />
                  {category === 'VIP'
                    ? category
                    : category[0] + category.slice(1).toLowerCase()}
                </li>
              ))}
            </ul>
          </div>
          <SeatPreviewPanel />
        </aside>
      </div>
    </PreviewLayout>
  );
}
