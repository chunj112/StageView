import { Mesh, Texture, type Group, type WebGLRenderer } from 'three';

/** Upload a few already decoded room textures without drawing an extra scene. */
export function prepareRoomTextures(
  renderer: WebGLRenderer,
  canUpload: () => boolean,
) {
  const queued = new Set<Texture>();
  const uploaded = new WeakSet<Texture>();
  let frame = 0;
  let idle = 0;
  let disposed = false;

  function schedule() {
    if (disposed || frame || idle || !queued.size) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      idle = window.requestIdleCallback(deadline => {
        idle = 0;
        // Give up the idle slot during camera motion instead of forcing an upload.
        if (!canUpload()) {
          queued.clear();
          return;
        }
        if (deadline.timeRemaining() >= 4) {
          const texture = queued.values().next().value;
          if (texture) {
            queued.delete(texture);
            try {
              renderer.initTexture(texture);
              uploaded.add(texture);
            } catch {
              queued.clear();
            }
          }
        }
        schedule();
      });
    });
  }

  return {
    add(room: Group) {
      if (disposed || !window.requestIdleCallback || !canUpload()) return;
      room.traverse(object => {
        if (!(object instanceof Mesh)) return;
        for (const material of [object.material].flat())
          for (const value of Object.values(material))
            if (value instanceof Texture && !uploaded.has(value)) queued.add(value);
      });
      schedule();
    },
    dispose() {
      disposed = true;
      queued.clear();
      if (frame) cancelAnimationFrame(frame);
      if (idle) window.cancelIdleCallback(idle);
    },
  };
}
