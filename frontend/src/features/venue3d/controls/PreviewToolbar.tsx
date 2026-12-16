import { GraphicsControl } from '../graphics/GraphicsControl';
import { ArrowLeft, Bug, Grid2X2, Mouse, RotateCcw, Scan } from 'lucide-react';
import { usePreviewStore } from '../../../stores/usePreviewStore';
import { useCameraState } from '../camera/cameraStateMachine';
import { SeatNavigation } from '../seating/SeatPreviewPanel';

export function PreviewToolbar() {
  const showGrid = usePreviewStore((state) => state.showGrid);
  const showDebug = usePreviewStore((state) => state.showDebug);
  const { toggleGrid, toggleDebug } = usePreviewStore.getState();
  const view = useCameraState((state) => state.view);
  const controls = useCameraState.getState();
  const seated = view.mode === 'SEAT_VIEW';

  return (
    <div className="preview-toolbar">
      <div className="preview-actions">
        {seated ? (
          <>
            <button
              type="button"
              className="preview-button reset-button"
              onClick={controls.back}
            >
              <ArrowLeft size={15} /> Back to map
            </button>
            <button
              type="button"
              className="preview-button"
              onClick={controls.aim}
            >
              <RotateCcw size={15} /> Reset sightline
            </button>
            <SeatNavigation />
          </>
        ) : (
          <>
            <button
              type="button"
              className="preview-button reset-button"
              onClick={() => controls.overview()}
            >
              <RotateCcw size={15} /> Reset view
            </button>
            <button
              type="button"
              className="preview-button"
              onClick={() => controls.overview(true)}
            >
              <Scan size={15} /> Top view
            </button>
            <button
              type="button"
              className="preview-button"
              aria-pressed={showGrid}
              onClick={toggleGrid}
            >
              <Grid2X2 size={15} /> Grid
            </button>
          </>
        )}
        <button
          type="button"
          className="preview-button"
          aria-pressed={showDebug}
          aria-controls="preview-debug"
          onClick={toggleDebug}
        >
          <Bug size={15} /> Debug
        </button>
        <GraphicsControl />
      </div>
      <p className="interaction-instructions">
        <Mouse size={16} />
        <span>
          {seated
            ? 'Drag to look around · Focus the view to use arrow keys'
            : 'Drag to orbit · Scroll or pinch to zoom · Right-drag or two-finger drag to pan'}
        </span>
      </p>
    </div>
  );
}
