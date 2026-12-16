import { MathUtils, type PerspectiveCamera } from 'three';
import { useCameraState } from '../camera/cameraStateMachine';
import {
  lookDirection,
  pitchLimit,
  stageLookAngles,
} from '../camera/seatedPose';

export function connectSeatedLook(
  canvas: HTMLCanvasElement,
  camera: PerspectiveCamera,
  invalidate: () => void,
) {
  const listeners = new AbortController();
  const { signal } = listeners;
  let angles = { yaw: 0, pitch: 0 };
  let pointer: { id: number; x: number; y: number } | null = null;
  const active = () => {
    const { view, moving } = useCameraState.getState();
    return view.mode === 'SEAT_VIEW' && !moving;
  };
  const apply = () => {
    camera.lookAt(lookDirection(angles.yaw, angles.pitch).add(camera.position));
    invalidate();
  };
  const aim = () => {
    angles = stageLookAngles(camera.position);
    apply();
  };
  const turn = (dx: number, dy: number) => {
    angles.yaw = (angles.yaw - dx) % (Math.PI * 2);
    angles.pitch = MathUtils.clamp(angles.pitch + dy, -pitchLimit, pitchLimit);
    apply();
  };

  canvas.tabIndex = 0;
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      if (!active() || event.button !== 0 || pointer) return;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      canvas.focus({ preventScroll: true });
      canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
    },
    { signal },
  );
  canvas.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerId !== pointer?.id || !active()) return;
      turn(
        (event.clientX - pointer.x) * 0.0045,
        (event.clientY - pointer.y) * 0.0045,
      );
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    },
    { signal },
  );
  for (const type of [
    'pointerup',
    'pointercancel',
    'lostpointercapture',
  ] as const) {
    canvas.addEventListener(
      type,
      (event) => {
        if (event.pointerId === pointer?.id) pointer = null;
      },
      { signal },
    );
  }
  canvas.addEventListener(
    'keydown',
    (event) => {
      const directions: Record<string, [number, number]> = {
        ArrowLeft: [0.085, 0],
        ArrowRight: [-0.085, 0],
        ArrowUp: [0, 0.085],
        ArrowDown: [0, -0.085],
      };
      const direction = directions[event.key];
      if (!active() || !direction) return;
      event.preventDefault();
      turn(...direction);
    },
    { signal },
  );

  return { aim, dispose: () => listeners.abort() };
}
