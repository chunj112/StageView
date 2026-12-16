import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { initialAuto, isSlowWindow, useGraphics } from './graphicsQuality';

export function AdaptiveGraphics() {
  const preference = useGraphics((state) => state.preference);
  const sampling = useRef({
    last: 0, elapsed: 0, frames: 0, slowWindows: 0, fastWindows: 0,
    changedAt: 0, desktopBudget: false,
  });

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
      const budget = base();
      sampling.current = { last: 0, elapsed: 0, frames: 0, slowWindows: 0, fastWindows: 0,
        changedAt: performance.now(), desktopBudget: budget !== 'LOW' };
      useGraphics.getState().setAutomatic(budget);
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [preference]);

  useFrame(() => {
    const current = useGraphics.getState();
    if (current.preference !== 'AUTO') return;
    const sample = sampling.current;
    if (!sample.desktopBudget) return;
    const now = performance.now();
    const elapsed = sample.last ? now - sample.last : Infinity;
    sample.last = now;
    if (elapsed > 180) {
      sample.frames = 0;
      sample.elapsed = 0;
      sample.slowWindows = 0;
      sample.fastWindows = 0;
      return;
    }
    sample.frames += 1;
    sample.elapsed += elapsed;
    if (sample.frames < 24) return;
    sample.slowWindows = isSlowWindow(sample.frames, sample.elapsed)
      ? sample.slowWindows + 1
      : 0;
    sample.fastWindows = sample.elapsed / sample.frames < 19 ? sample.fastWindows + 1 : 0;
    sample.frames = 0;
    sample.elapsed = 0;
    if (current.automatic !== 'LOW' && sample.slowWindows >= 2) {
      current.setAutomatic('LOW');
      sample.changedAt = now;
      sample.fastWindows = 0;
    } else if (current.automatic === 'LOW' && sample.fastWindows >= 6 &&
      now - sample.changedAt >= 15_000) {
      current.setAutomatic('MEDIUM');
      sample.changedAt = now;
      sample.slowWindows = 0;
    }
  });
  return null;
}
