import { isSilentQaActive } from './silent-qa.js';

export interface RenderCounters {
  calls: number;
  triangles: number;
  lines: number;
  points: number;
}

/** Structural adapter: importing this entry never loads Three or a UI framework. */
export interface ProbeRenderer<Args extends unknown[]> {
  render(...args: Args): unknown;
  info: {
    autoReset: boolean;
    reset(): void;
    render: RenderCounters;
    memory: { geometries: number; textures: number };
    programs?: readonly unknown[] | null;
  };
}

export interface RenderFrameSample extends RenderCounters {
  sequence: number;
  dispatches: number;
  failedDispatches: number;
  frameCpuMs: number;
  renderCpuMs: number;
  geometries: number;
  textures: number;
  programs: number | null;
}

const owners = new WeakSet<object>();
const timerOwners = new WeakSet<object>();

function requireSilentQa() {
  if (!isSilentQaActive()) throw new Error('Render probes require active silent QA');
}

/**
 * Caller brackets its existing frame with begin/end. No animation or render is scheduled.
 * One owner per renderer keeps counter reset and restoration deterministic.
 */
export function createRenderFrameProbe<Args extends unknown[]>(
  renderer: ProbeRenderer<Args>,
  now: () => number = () => performance.now(),
) {
  requireSilentQa();
  if (owners.has(renderer)) throw new Error('Renderer already has an active frame probe');
  const originalRender = renderer.render;
  let frameAutoReset = renderer.info.autoReset;
  let active = false;
  let disposed = false;
  let sequence = 0;
  let started = 0;
  let dispatches = 0;
  let failedDispatches = 0;
  let renderCpuMs = 0;
  let renderDepth = 0;
  const wrappedRender = function (this: ProbeRenderer<Args>, ...args: Args) {
    if (!active) return originalRender.apply(this, args);
    const before = now();
    renderDepth++;
    dispatches++;
    try {
      return originalRender.apply(this, args);
    } catch (error) {
      failedDispatches++;
      throw error;
    } finally {
      renderDepth--;
      if (renderDepth === 0) renderCpuMs += now() - before;
    }
  };
  renderer.render = wrappedRender;
  owners.add(renderer);

  return {
    beginFrame(): void {
      if (disposed || active) throw new Error('Frame probe cannot begin this frame');
      started = now();
      frameAutoReset = renderer.info.autoReset;
      renderer.info.autoReset = false;
      try {
        renderer.info.reset();
      } catch (error) {
        renderer.info.autoReset = frameAutoReset;
        throw error;
      }
      dispatches = 0;
      failedDispatches = 0;
      renderCpuMs = 0;
      active = true;
    },
    endFrame(): RenderFrameSample {
      if (!active) throw new Error('Frame probe has no active frame');
      const frameCpuMs = now() - started;
      active = false;
      if (renderer.info.autoReset === false) renderer.info.autoReset = frameAutoReset;
      return {
        sequence: ++sequence,
        dispatches,
        failedDispatches,
        frameCpuMs,
        renderCpuMs,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        lines: renderer.info.render.lines,
        points: renderer.info.render.points,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        programs: renderer.info.programs?.length ?? null,
      };
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      if (active && renderer.info.autoReset === false) renderer.info.autoReset = frameAutoReset;
      active = false;
      // A later owner can wrap our function. Its wrapper must survive cleanup.
      if (renderer.render === wrappedRender) renderer.render = originalRender;
      owners.delete(renderer);
    },
  };
}

export interface GpuFrameSample {
  sequence: number;
  elapsedMs: number;
}

/** Nonblocking WebGL2 timer. The caller polls in a later frame and records support explicitly. */
export function createWebGl2FrameTimer(gl: WebGL2RenderingContext) {
  requireSilentQa();
  if (timerOwners.has(gl)) throw new Error('Context already has an active GPU frame timer');
  const extension = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const counterBits: unknown = extension
    ? gl.getQuery(extension.TIME_ELAPSED_EXT, extension.QUERY_COUNTER_BITS_EXT)
    : 0;
  const supported = typeof counterBits === 'number' && counterBits > 0;
  const target = supported ? extension!.TIME_ELAPSED_EXT : undefined;
  timerOwners.add(gl);
  const pending: { query: WebGLQuery; sequence: number }[] = [];
  let active: { query: WebGLQuery; sequence: number } | undefined;
  let disposed = false;
  let contextLost = false;

  const clear = () => {
    for (const { query } of pending) gl.deleteQuery(query);
    pending.length = 0;
  };

  const markContextLost = () => {
    contextLost = true;
    if (active) {
      gl.deleteQuery(active.query);
      active = undefined;
    }
    clear();
  };
  const lostContext = () => {
    if (!contextLost && !gl.isContextLost()) return false;
    markContextLost();
    return true;
  };
  gl.canvas.addEventListener('webglcontextlost', markContextLost);

  const finish = () => {
    if (disposed || target === undefined) return;
    if (lostContext() || !active) return;
    // Never end another tool's query if ownership changed during the frame.
    if (gl.getQuery(target!, gl.CURRENT_QUERY) === active.query) {
      gl.endQuery(target!);
      pending.push(active);
    } else {
      gl.deleteQuery(active.query);
    }
    active = undefined;
  };

  return {
    supported,
    beginFrame(sequence: number): boolean {
      if (disposed || target === undefined) return false;
      if (lostContext() || active || pending.length >= 3) return false;
      if (gl.getQuery(target, gl.CURRENT_QUERY)) return false;
      const query = gl.createQuery();
      if (!query) return false;
      gl.beginQuery(target, query);
      active = { query, sequence };
      return true;
    },
    endFrame: finish,
    poll(): { disjoint: boolean; samples: GpuFrameSample[] } {
      if (disposed || !supported || lostContext()) return { disjoint: false, samples: [] };
      if (gl.getParameter(extension!.GPU_DISJOINT_EXT)) {
        finish();
        clear();
        return { disjoint: true, samples: [] };
      }
      const samples: GpuFrameSample[] = [];
      for (let i = pending.length - 1; i >= 0; i--) {
        const entry = pending[i]!;
        if (!gl.getQueryParameter(entry.query, gl.QUERY_RESULT_AVAILABLE)) continue;
        const nanoseconds: unknown = gl.getQueryParameter(entry.query, gl.QUERY_RESULT);
        if (typeof nanoseconds === 'number' && Number.isFinite(nanoseconds) && nanoseconds >= 0)
          samples.push({ sequence: entry.sequence, elapsedMs: nanoseconds / 1e6 });
        gl.deleteQuery(entry.query);
        pending.splice(i, 1);
      }
      return { disjoint: false, samples: samples.reverse() };
    },
    dispose(): void {
      if (disposed) return;
      finish();
      disposed = true;
      clear();
      gl.canvas.removeEventListener('webglcontextlost', markContextLost);
      timerOwners.delete(gl);
    },
  };
}
