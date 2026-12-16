import type { SeatStatus } from '../../../types/venue';
import { ArenaInterior } from '../geometry/ArenaDetail';
import { AdaptiveGraphics } from '../graphics/AdaptiveGraphics';
import { SeatContact } from '../graphics/SeatContact';
import { effectiveQuality, useGraphics, useQualityProfile } from '../graphics/graphicsQuality';
import { StageAtmosphere } from '../lighting/StageAtmosphere';
import { Canvas, useThree } from '@react-three/fiber';
import { TriangleAlert } from 'lucide-react';
import {
  Component,
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { Mesh, MeshPhysicalMaterial, type Group, type InstancedMesh } from 'three';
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
import { useCameraState } from '../camera/cameraStateMachine';
import { useApprovedArena } from '../assets/useApprovedArena';
import { prepareRoomTextures } from '../assets/idleRoomTextures';
import type { ApprovedLayout } from '../assets/approvedLayout';
import { ApprovedSeats } from '../seating/ApprovedSeats';
import { blockTargets, BlockOutline, type SectionHit } from '../seating/SectionTargets';
import { ApprovedLighting } from '../lighting/ApprovedLighting';
import { SeatStatusMarks } from '../seating/SeatStatusMarks';
import { seatById } from '../seating/demoInventory';

export type VenueAssetStatus = { phase: 'loading' | 'ready' | 'fallback' | 'mismatch'; pending?: boolean; progress?: string };
type BookingInteraction = {
  retry: number;
  onStatus: (status: VenueAssetStatus) => void;
  onSectionHover: (hover: SectionHit | null) => void;
  onSection: (sectionId: string, blockId: string) => void;
  onSeat: (id: string) => void;
};
const ignoreSectionHover = () => {};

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
  booking,
}: {
  cover: RefObject<HTMLDivElement | null>;
  matching?: ReadonlySet<string>;
  availability?: ReadonlyMap<string, SeatStatus>;
  booking?: BookingInteraction;
}) {
  const arena = useRef<Group>(null);
  const showGrid = usePreviewStore((state) => state.showGrid);
  const showDebug = usePreviewStore((state) => state.showDebug);
  const gridSize = Math.max(venueConfig.venue.width, venueConfig.venue.length);
  const quality = useGraphics(effectiveQuality);
  const view = useCameraState(state => state.view);
  const seated = view.mode === 'SEAT_VIEW';
  const preparingSeat = useCameraState(state => state.moving && state.request?.kind === 'seat');
  const preparingSection = useCameraState(state => state.moving &&
    state.request?.kind === 'map' && state.request.view.mode === 'SECTION');
  const needDetail = view.mode !== 'OVERVIEW' || preparingSeat;
  const wantsRoom = seated || preparingSeat;
  const map = useCameraState(state => state.map);
  const [hover, setHover] = useState<SectionHit | null>(null);
  const gl = useThree(state => state.gl);
  const attempt = booking?.retry ?? 0;
  const warmup = useRef<ReturnType<typeof prepareRoomTextures> | null>(null);
  const onInteriorPrepared = useMemo(() => (room: Group) => warmup.current?.add(room), []);
  useEffect(() => {
    const preparation = prepareRoomTextures(gl, () => {
      const { view, moving } = useCameraState.getState();
      return view.mode === 'SECTION' && !moving && !document.hidden;
    });
    warmup.current = preparation;
    return () => {
      warmup.current = null;
      preparation.dispose();
    };
  }, [gl, attempt]);
  const selected = useApprovedArena(Boolean(booking), needDetail, wantsRoom,
    view.mode === 'SECTION', preparingSection, attempt, onInteriorPrepared);
  const model = selected.model;
  const layout = useRef<ApprovedLayout | undefined>(undefined);
  const collision = useRef<InstancedMesh[] | null>(null);
  const approvedLayout = model?.layout;
  const blocks = useMemo(() => blockTargets(approvedLayout), [approvedLayout]);
  const targets = useMemo(() => approvedLayout && [
    approvedLayout.sightlineTargets.stage_center, approvedLayout.sightlineTargets.led_center,
  ], [approvedLayout]);
  const invalidate = useThree(state => state.invalidate);
  const scene = useThree(state => state.scene);
  const camera = useThree(state => state.camera);
  const warmKeys = useRef(new Set<string>());
  const report = booking?.onStatus;
  useEffect(() => { report?.(selected); }, [report, selected]);
  useLayoutEffect(() => {
    const first = approvedLayout && !layout.current;
    layout.current = approvedLayout;
    if (first && useCameraState.getState().view.mode === 'OVERVIEW' &&
      !useCameraState.getState().moving) useCameraState.getState().overview();
  }, [approvedLayout]);

  useLayoutEffect(() => {
    if (!model) return;
    for (const [id, group] of Object.entries(model.groups)) {
      group.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        object.castShadow = seated && quality === 'HIGH' && (id === 'stage' || id === 'railings');
        object.receiveShadow = seated && quality === 'HIGH' && ['stage','floor','grandstands'].includes(id);
        for (const material of [object.material].flat()) {
          if (!(material instanceof MeshPhysicalMaterial)) continue;
          // These are small fixture lenses. Keep their PBR highlights without
          // allocating a full-scene transmission pass for them.
          if (material.transmission > 0) {
            material.transmission = 0;
            material.needsUpdate = true;
          }
        }
      });
    }
    invalidate();
  }, [model, seated, quality, invalidate]);
  useEffect(() => {
    if (!seated || !preparingSeat || selected.pending || !model ||
      !gl.getContext().getExtension('KHR_parallel_shader_compile')) return;
    const key = [booking?.retry, quality].join(':');
    if (warmKeys.current.has(key)) return;
    warmKeys.current.add(key);
    void gl.compileAsync(scene, camera).catch(() => warmKeys.current.delete(key));
  }, [booking?.retry, seated, preparingSeat, selected.pending, model, quality, gl, scene, camera]);
  const onSectionHover = booking?.onSectionHover;
  const handleHover = useMemo(() => onSectionHover ? (value: SectionHit | null) => {
    setHover(value);
    onSectionHover(value);
  } : ignoreSectionHover, [onSectionHover]);

  return (
    <>
      <color attach="background" args={['#101523']} />
      {model ? <ApprovedLighting seated={seated} quality={quality} /> : <VenueLighting />}
      <AdaptiveGraphics />
      {!model && <><ArenaInterior /><StageAtmosphere /><SeatContact /></>}
      <group ref={arena} name="StageView indoor arena">
        {model ? <>
          {Object.entries(model.groups).map(([id, object]) =>
            !id.startsWith('seat-') && (seated || !['roof', 'interior'].includes(id))
              ? <primitive key={id} object={object} name={'Approved asset | ' + id} dispose={null} /> : null
          )}
          <ApprovedSeats layout={model.layout} groups={model.groups} seated={seated}
            section={map}
            nearBlock={seated && quality !== 'LOW' ? seatById.get(view.seatId)?.blockId : undefined}
            detailedMap={quality === 'HIGH' || (quality === 'MEDIUM' && map.mode === 'SECTION' && Boolean(map.blockId))}
            collisionRef={collision}
            matching={matching} availability={availability} />
        </> : <>
          <VenueGeometry />
          <SeatInstances matching={matching} availability={availability} />
        </>}
      </group>
      <OverviewControls arena={arena} cover={cover} layout={layout} />
      <SeatPicker arena={arena} booking={Boolean(booking)} blocks={blocks} matching={matching}
        onSectionHover={handleHover} onSection={booking?.onSection} onSeat={booking?.onSeat} />
      <VisibilityEvaluator arena={arena} targets={targets} collision={collision} ready={!booking ||
        (selected.phase === 'ready' && !selected.pending && Boolean(model))} />
      <SeatHighlight />
      {booking && !seated && <SeatStatusMarks map={map} availability={availability} matching={matching} />}
      {booking && view.mode !== 'SEAT_VIEW' && blocks.filter(block =>
        block.id === hover?.id || (view.mode === 'SECTION' && block.id === view.blockId),
      ).map(block => <BlockOutline key={block.id} target={block} active={view.mode === 'SECTION'} />)}
      {!booking && showGrid && (
        <gridHelper
          position={[0, 0.028, 0]}
          args={[gridSize, gridSize, '#22d3ee', '#536589']}
        />
      )}
      {showDebug && !booking && <RendererDiagnostics />}
    </>
  );
}

export const VenueViewport = memo(function VenueViewport({
  matching,
  availability,
  onUnavailable,
  vietnamese = false,
  booking,
}: {
  matching?: ReadonlySet<string>;
  availability?: ReadonlyMap<string, SeatStatus>;
  onUnavailable?: () => void;
  vietnamese?: boolean;
  booking?: BookingInteraction;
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
          booking={booking}
        />
      </Canvas>
      <div ref={cover} className="camera-cover" aria-hidden="true" />
    </ViewportBoundary>
  );
});
