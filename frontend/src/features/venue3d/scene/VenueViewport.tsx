import type { SeatStatus } from '../../../types/venue';
import { ArenaInterior } from '../geometry/ArenaDetail';
import { AdaptiveGraphics } from '../graphics/AdaptiveGraphics';
import { SeatContact } from '../graphics/SeatContact';
import { useQualityProfile } from '../graphics/graphicsQuality';
import { StageAtmosphere } from '../lighting/StageAtmosphere';
import { Canvas } from '@react-three/fiber';
import { TriangleAlert } from 'lucide-react';
import {
  Component,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import type { Group } from 'three';
import { venueConfig } from '../../../config/venueConfig';
import { usePreviewStore } from '../../../stores/usePreviewStore';
import { overviewCamera } from '../camera/cameraConfig';
import { OverviewControls } from '../controls/OverviewControls';
import { VenueGeometry } from '../geometry/VenueGeometry';
import { VenueLighting } from '../lighting/VenueLighting';
import { SeatInstances } from '../seating/SeatInstances';
import { SeatHighlight } from '../seating/SeatHighlight';
import { SeatPicker } from '../seating/SeatPicker';
import { VisibilityEvaluator } from '../seating/VisibilityEvaluator';
import { RendererDiagnostics } from './RendererDiagnostics';

function supportsWebGL() {
  try {
    const context = document.createElement('canvas').getContext('webgl2');
    if (!context) return false;
    context.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function ViewportError({ unsupported = false }: { unsupported?: boolean }) {
  return (
    <div className="viewport-error" role="alert">
      <TriangleAlert size={26} />
      <strong>
        {unsupported
          ? 'WebGL 2 is unavailable'
          : 'The 3D scene could not start'}
      </strong>
      <p>
        Use a browser and device with WebGL 2 and hardware acceleration enabled,
        then reload.
      </p>
    </div>
  );
}

class ViewportBoundary extends Component<
  { children: ReactNode; onUnavailable?: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  componentDidCatch() {
    this.props.onUnavailable?.();
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <ViewportError /> : this.props.children;
  }
}

function ArenaScene({
  cover,
  matching,
  availability,
}: {
  cover: RefObject<HTMLDivElement | null>;
  matching?: ReadonlySet<string>;
  availability?: ReadonlyMap<string, SeatStatus>;
}) {
  const arena = useRef<Group>(null);
  const showGrid = usePreviewStore((state) => state.showGrid);
  const showDebug = usePreviewStore((state) => state.showDebug);
  const gridSize = Math.max(venueConfig.venue.width, venueConfig.venue.length);

  return (
    <>
      <color attach="background" args={['#101523']} />
      <VenueLighting />
      <AdaptiveGraphics />
      <ArenaInterior />
      <StageAtmosphere />
      <SeatContact />
      <group ref={arena} name="StageView indoor arena">
        <VenueGeometry />
        <SeatInstances matching={matching} availability={availability} />
      </group>
      <OverviewControls arena={arena} cover={cover} />
      <SeatPicker arena={arena} />
      <VisibilityEvaluator arena={arena} />
      <SeatHighlight />
      {showGrid && (
        <gridHelper
          position={[0, 0.028, 0]}
          args={[gridSize, gridSize, '#22d3ee', '#536589']}
        />
      )}
      {showDebug && <RendererDiagnostics />}
    </>
  );
}

export function VenueViewport({
  matching,
  availability,
  onUnavailable,
  vietnamese = false,
}: {
  matching?: ReadonlySet<string>;
  availability?: ReadonlyMap<string, SeatStatus>;
  onUnavailable?: () => void;
  vietnamese?: boolean;
} = {}) {
  const cover = useRef<HTMLDivElement>(null);
  const graphics = useQualityProfile();
  const [supported] = useState(supportsWebGL);

  useEffect(() => {
    if (!supported) onUnavailable?.();
  }, [supported, onUnavailable]);
  if (!supported) return onUnavailable ? null : <ViewportError unsupported />;

  return (
    <ViewportBoundary onUnavailable={onUnavailable}>
      <Canvas
        aria-label={
          vietnamese
            ? 'Mô hình 3D tương tác của StageView'
            : 'Interactive 3D model of the StageView arena'
        }
        camera={{
          fov: overviewCamera.fov,
          near: overviewCamera.near,
          far: overviewCamera.far,
          position: [24, 90, 100],
        }}
        frameloop="demand"
        dpr={Math.min(
          graphics.dpr,
          typeof window === 'undefined' ? 1 : window.devicePixelRatio,
        )}
        shadows={graphics.shadow ? 'percentage' : false}
        gl={{ alpha: false, antialias: true }}
        fallback={<ViewportError unsupported />}
      >
        <ArenaScene
          cover={cover}
          matching={matching}
          availability={availability}
        />
      </Canvas>
      <div ref={cover} className="camera-cover" aria-hidden="true" />
    </ViewportBoundary>
  );
}
