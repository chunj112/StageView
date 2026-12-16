import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { usePreviewStore } from '../../../stores/usePreviewStore';

export function RendererDiagnostics() {
  const sample = useRef({ startedAt: 0, frames: 0 });
  const requestFrame = useThree((state) => state.invalidate);
  useEffect(() => requestFrame(), [requestFrame]);

  useFrame(({ gl, scene, camera, invalidate }) => {
    gl.render(scene, camera);
    const now = performance.now();
    const period = sample.current;
    if (!period.startedAt) period.startedAt = now;
    else period.frames += 1;
    const elapsed = now - period.startedAt;
    if (elapsed >= 600) {
      usePreviewStore.getState().updateStats({
        fps: Math.round((period.frames * 1000) / elapsed),
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
      });
      period.startedAt = now;
      period.frames = 0;
    }
    invalidate();
  }, 1);

  return null;
}
