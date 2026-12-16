import { Euler, MathUtils, type PerspectiveCamera } from 'three';
import { useCameraState } from '../camera/cameraStateMachine';
import {
  pitchLimit,
  stageLookAngles,
} from '../camera/seatedPose';

const keyTurns: Record<string, [number, number]> = {
  ArrowLeft: [0.085, 0],
  ArrowRight: [-0.085, 0],
  ArrowUp: [0, 0.085],
  ArrowDown: [0, -0.085],
};

export function connectSeatedLook(
  canvas: HTMLCanvasElement,
  camera: PerspectiveCamera,
  invalidate: () => void,
) {
  const listeners = new AbortController();
  const { signal } = listeners;
  const rotation = new Euler(0, 0, 0, 'YXZ');
  let yaw = 0;
  let pitch = 0;
  let targetYaw = 0;
  let targetPitch = 0;
  let pending = false;
  let pointer: { id: number; x: number; y: number } | null = null;
  const active = () => {
    const { view, moving } = useCameraState.getState();
    return view.mode === 'SEAT_VIEW' && !moving;
  };
  const apply = () => {
    camera.quaternion.setFromEuler(rotation.set(pitch, -yaw, 0));
  };
  const aim = () => {
    const angles = stageLookAngles(camera.position);
    yaw = targetYaw = angles.yaw;
    pitch = targetPitch = angles.pitch;
    pending = false;
    apply();
    invalidate();
  };
  const turn = (dx: number, dy: number) => {
    targetYaw -= dx;
    targetPitch = MathUtils.clamp(targetPitch + dy, -pitchLimit, pitchLimit);
    pending = true;
    invalidate();
  };
  const snapToTarget = () => {
    yaw = targetYaw %= Math.PI * 2;
    pitch = targetPitch;
    pending = false;
  };
  const update = (delta: number) => {
    if (!pending || !active()) return;
    const blend = 1 - Math.exp(-Math.min(delta, .1) / .024);
    yaw += (targetYaw - yaw) * blend;
    pitch += (targetPitch - pitch) * blend;
    pending = Math.abs(targetYaw - yaw) + Math.abs(targetPitch - pitch) > .001;
    if (!pending) snapToTarget();
    apply();
    if (pending) invalidate();
  };
  const cancel = () => {
    if (pointer && canvas.hasPointerCapture(pointer.id)) canvas.releasePointerCapture(pointer.id);
    pointer = null;
    pending = false;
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
      const direction = keyTurns[event.key];
      if (!active() || !direction) return;
      event.preventDefault();
      turn(...direction);
      // Discrete keyboard steps stay immediate. Pointer drags are batched.
      snapToTarget();
      apply();
    },
    { signal },
  );

  return { aim, update, cancel, dispose: () => { cancel(); listeners.abort(); } };
}
