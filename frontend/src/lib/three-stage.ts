import { WebGLRenderer } from 'three';

// Both views redraw on resize/selection, even when the animation is stopped.
export function threeStage(host: HTMLElement, onFailure: () => void) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', {alpha:true, antialias:true, powerPreference:'low-power'});
  if (!context) throw Error('WebGL 2 unavailable');
  const renderer = new WebGLRenderer({canvas, context, alpha:true, antialias:true});
  host.append(canvas);
  let draw: ((seconds: number) => void) | undefined;
  let paused = true, disposed = false, frame = 0, last = 0, time = 0;

  function render() {
    try { draw?.(time); } catch { onFailure(); }
  }
  function animate(now: number) {
    frame = requestAnimationFrame(animate);
    if (now - last < 1000 / 30 - 1) return;
    time += Math.min(80, now - last) / 1000;
    last = now;
    render();
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (disposed || document.hidden || !draw) return;
    last = performance.now();
    if (!paused) frame = requestAnimationFrame(animate);
    render();
  }
  canvas.addEventListener('webglcontextlost', onFailure);
  document.addEventListener('visibilitychange', sync);
  return {
    renderer,
    show(w: number, h: number, paint: (seconds: number) => void) {
      if (disposed) return;
      const ratio = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(2400000 / (w*h)));
      if (canvas.width !== Math.floor(w*ratio) || canvas.height !== Math.floor(h*ratio)) {
        renderer.setDrawingBufferSize(w, h, ratio);
      }
      draw = paint;
      sync();
    },
    pause(value: boolean) {
      if (paused === value) return;
      paused = value;
      sync();
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', sync);
      canvas.removeEventListener('webglcontextlost', onFailure);
      renderer.dispose();
      if (!context.isContextLost()) renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
