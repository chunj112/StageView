import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import {
  useLayoutEffect,
  useRef,
  type ElementRef,
  type RefObject,
} from 'react';
import {
  Box3,
  MathUtils,
  PerspectiveCamera,
  TOUCH,
  Vector3,
  type Group,
} from 'three';
import {
  useCameraState,
  type CameraCommand,
  type MapMode,
} from '../camera/cameraStateMachine';
import { fadeToPose, flyToSection } from '../camera/CameraTransition';
import { overviewCamera } from '../camera/cameraConfig';
import { frameArena } from '../camera/frameArena';
import { seatedFov } from '../camera/seatedPose';
import { seatById, sectionById } from '../seating/demoInventory';
import { connectSeatedLook } from './SeatedLookController';
import type { ApprovedLayout } from '../assets/approvedLayout';

const touchControls = { ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN };
type MapPose = { view: MapMode; position: Vector3; target: Vector3 };

const sectionBounds = new Map(
  Array.from(sectionById, ([id, section]) => {
    const bounds = new Box3().setFromPoints(
      section.seats.map((seat) => new Vector3(...seat.position)),
    );
    bounds.expandByVector(new Vector3(0.8, 0, 0.8));
    bounds.max.y += 1.05;
    return [id, bounds];
  }),
);

const clearanceHeight =
  Math.max(...Array.from(sectionBounds.values(), (box) => box.max.y)) + 2;

export function OverviewControls({
  arena,
  cover,
  layout,
}: {
  arena: RefObject<Group | null>;
  cover: RefObject<HTMLDivElement | null>;
  layout?: RefObject<ApprovedLayout | undefined>;
}) {
  const controls = useRef<ElementRef<typeof OrbitControls>>(null);
  const lookRef = useRef<ReturnType<typeof connectSeatedLook> | null>(null);
  const bounds = useRef(new Box3());
  const manuallyMoved = useRef(false);
  const get = useThree((state) => state.get);
  const invalidate = useThree((state) => state.invalidate);
  const options = overviewCamera;
  useFrame((_, delta) => lookRef.current?.update(delta));

  useLayoutEffect(() => {
    const orbitElement = controls.current;
    const curtainElement = cover.current;
    const { camera: activeCamera, gl } = get();
    if (
      !arena.current ||
      !orbitElement ||
      !curtainElement ||
      !(activeCamera instanceof PerspectiveCamera)
    )
      return;
    const orbit = orbitElement;
    const curtain = curtainElement;
    const camera = activeCamera;
    bounds.current.setFromObject(arena.current);
    const state = useCameraState.getState;
    const look = connectSeatedLook(gl.domElement, camera, invalidate);
    lookRef.current = look;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const overview: MapMode = { mode: 'OVERVIEW' };
    let stableMap: MapPose;
    let savedMap: MapPose | null = null;
    let animation: { kill: () => void } | undefined;
    let topView = false;

    function fitted(view: MapMode, top = false): MapPose {
      const { width, height } = get().size;
      const approved = layout?.current;
      const physical = view.mode === 'SECTION' && (
        view.blockId ? approved?.blocks.find(block => block.id === view.blockId)?.bounds
          : approved?.sections.find(section => section.id === view.sectionId)?.bounds
      );
      const box = physical
        ? new Box3(new Vector3(...physical.min), new Vector3(...physical.max))
        :
        view.mode === 'SECTION'
          ? (sectionBounds.get(view.sectionId) ?? bounds.current)
          : bounds.current;
      const direction = top ? options.topDirection : approved?.cameras.DEFAULT_OVERVIEW.position ?? options.direction;
      return {
        view,
        ...frameArena(box, width / Math.max(1, height), direction, Boolean(physical)),
      };
    }

    function setFov(fov: number) {
      if (camera.fov === fov) return;
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    function applyMap(pose: MapPose) {
      setFov(options.fov);
      camera.position.copy(pose.position);
      orbit.target.copy(pose.target);
      orbit.update();
      stableMap = pose;
      invalidate();
    }

    function finish() {
      curtain.style.opacity = '0';
      const { view } = state();
      orbit.enabled = view.mode !== 'SEAT_VIEW';
      state().commit(view, false);
      invalidate();
    }

    function capture(view: MapMode): MapPose {
      return {
        view,
        position: camera.position.clone(),
        target: orbit.target.clone(),
      };
    }

    function command(request: CameraCommand) {
      const { view, moving } = state();
      if (request.kind === 'aim') {
        if (view.mode === 'SEAT_VIEW' && !moving) look.aim();
        return;
      }
      if (request.kind === 'zoom') {
        if (view.mode === 'SEAT_VIEW' || moving) return;
        const direction = camera.position.clone().sub(orbit.target);
        const distance = MathUtils.clamp(
          direction.length() * request.ratio,
          options.minDistance,
          options.maxDistance,
        );
        camera.position.copy(orbit.target).add(direction.setLength(distance));
        manuallyMoved.current = true;
        orbit.update();
        invalidate();
        return;
      }
      if (request.kind === 'back' && !savedMap) return;
      if (
        request.kind === 'seat' &&
        view.mode === 'SEAT_VIEW' &&
        view.seatId === request.seatId &&
        !moving
      ) {
        look.aim();
        return;
      }
      if (view.mode !== 'SEAT_VIEW' && !moving) stableMap = capture(view);
      animation?.kill();
      look.cancel();
      orbit.enabled = false;
      state().commit(view, true);

      if (request.kind === 'seat') {
        const seat = seatById.get(request.seatId)!;
        savedMap ??= stableMap;
        const apply = () => {
          setFov(seatedFov);
          const approvedSeat = layout?.current?.seats.find((row) => row.id === seat.id);
          camera.position.set(...(approvedSeat?.eyePosition ?? seat.eyePosition));
          look.aim();
          state().commit({ mode: 'SEAT_VIEW', seatId: seat.id }, true);
        };
        if (reduced.matches) {
          apply();
          finish();
        } else animation = fadeToPose(curtain, apply, finish);
        return;
      }

      const throughCurtain =
        view.mode === 'SEAT_VIEW' ||
        Boolean(savedMap) ||
        Number(curtain.style.opacity) > 0;
      const restore = request.kind === 'back';
      if (!restore) topView = Boolean(request.top);
      const pose =
        request.kind === 'back' ? savedMap! : fitted(request.view, request.top);
      savedMap = null;
      manuallyMoved.current = restore;
      const apply = () => {
        applyMap(pose);
        state().commit(pose.view, true);
      };
      if (
        reduced.matches ||
        (!throughCurtain && pose.view.mode === 'OVERVIEW')
      ) {
        apply();
        finish();
      } else if (throughCurtain || camera.position.y < clearanceHeight)
        animation = fadeToPose(curtain, apply, finish);
      else
        animation = flyToSection(
          camera,
          orbit.target,
          pose.target,
          pose.position,
          invalidate,
          () => {
            apply();
            finish();
          },
        );
    }

    applyMap(fitted(overview));
    state().commit(overview, false);
    const unlisten = useCameraState.subscribe((next, previous) => {
      if (next.request && next.request !== previous.request)
        command(next.request);
    });
    const unresize = observeResize();
    function observeResize() {
      // Resize events come from the browser; R3F updates its canvas bounds before this frame.
      let frame = 0;
      const observer = new ResizeObserver(() => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          const { view, moving } = state();
          if (!moving && !manuallyMoved.current && view.mode !== 'SEAT_VIEW')
            applyMap(fitted(view, topView));
        });
      });
      observer.observe(gl.domElement);
      return () => {
        observer.disconnect();
        cancelAnimationFrame(frame);
      };
    }

    return () => {
      unlisten();
      unresize();
      look.dispose();
      lookRef.current = null;
      animation?.kill();
      curtain.style.opacity = '0';
    };
  }, [arena, cover, get, invalidate, options, layout]);

  function boundPan() {
    const orbit = controls.current;
    const box = bounds.current;
    if (!orbit || box.isEmpty()) return;
    const { x, y, z } = orbit.target;
    orbit.target.set(
      MathUtils.clamp(x, box.min.x, box.max.x),
      MathUtils.clamp(y, 0, 5),
      MathUtils.clamp(z, box.min.z, box.max.z),
    );
    orbit.object.position.x += orbit.target.x - x;
    orbit.object.position.y += orbit.target.y - y;
    orbit.object.position.z += orbit.target.z - z;
  }

  return (
    <OrbitControls
      ref={controls}
      screenSpacePanning={false}
      enableDamping={false}
      minDistance={options.minDistance}
      maxDistance={options.maxDistance}
      minPolarAngle={options.minPolarAngle}
      maxPolarAngle={options.maxPolarAngle}
      touches={touchControls}
      onStart={() => {
        manuallyMoved.current = true;
      }}
      onChange={boundPan}
    />
  );
}
