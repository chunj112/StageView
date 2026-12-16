import gsap from 'gsap';
import { type PerspectiveCamera, type Vector3 } from 'three';

export function fadeToPose(
  cover: HTMLElement,
  apply: () => void,
  done: () => void,
) {
  return gsap
    .timeline({ onComplete: done })
    .to(cover, { opacity: 1, duration: 0.20, ease: 'power2.inOut' })
    .call(apply)
    .to(cover, { opacity: 0, duration: 0.34, ease: 'power2.inOut' });
}

export function flyToSection(
  camera: PerspectiveCamera,
  startTarget: Vector3,
  target: Vector3,
  destination: Vector3,
  invalidate: () => void,
  done: () => void,
) {
  const start = camera.position.clone();
  const from = startTarget.clone();
  const aim = from.clone();
  const state = { progress: 0 };
  return gsap.to(state, {
    progress: 1,
    duration: 1.1,
    ease: 'power2.inOut',
    onComplete: done,
    onUpdate: () => {
      const t = state.progress;
      camera.position.lerpVectors(start, destination, t);
      camera.position.y += Math.sin(Math.PI * t) * 17;
      camera.lookAt(aim.lerpVectors(from, target, t));
      invalidate();
    },
  });
}
