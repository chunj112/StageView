import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { initialAuto, isSlowWindow, useGraphics } from './graphicsQuality';

export function AdaptiveGraphics() {
  const preference = useGraphics((state) => state.preference);
  const sampling = useRef({ last: 0, elapsed: 0, frames: 0, slowWindows: 0 });

  useEffect(() => {
    if (preference !== 'AUTO') return;
    const memory = (navigator as Navigator & { deviceMemory?: number })
      .deviceMemory;
    const base = () =>
      initialAuto({
        width: window.innerWidth,
        cores: navigator.hardwareConcurrency || 8,
        memory,
      });
    const resize = () => {
      if (base() === 'LOW') useGraphics.getState().setAutomatic('LOW');
    };
    sampling.current = { last: 0, elapsed: 0, frames: 0, slowWindows: 0 };
    useGraphics.getState().setAutomatic(base());
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [preference]);

  useFrame(() => {
    const current = useGraphics.getState();
    if (current.preference !== 'AUTO' || current.automatic === 'LOW') return;
    const sample = sampling.current;
    const now = performance.now();
    const elapsed = sample.last ? now - sample.last : Infinity;
    sample.last = now;
    if (elapsed > 180) {
      sample.frames = 0;
      sample.elapsed = 0;
      return;
    }
    sample.frames += 1;
    sample.elapsed += elapsed;
    if (sample.frames < 24) return;
    sample.slowWindows = isSlowWindow(sample.frames, sample.elapsed)
      ? sample.slowWindows + 1
      : 0;
    sample.frames = 0;
    sample.elapsed = 0;
    if (sample.slowWindows >= 2) current.setAutomatic('LOW');
  });
  return null;
}
