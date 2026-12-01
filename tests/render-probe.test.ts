import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRenderFrameProbe, createWebGl2FrameTimer } from '../src/render-probe.js';
import { _resetSilentQaForTests, activateSilentQa } from '../src/silent-qa.js';

function renderer() {
  let time = 0;
  const counters = { calls: 0, triangles: 0, lines: 0, points: 0 };
  const result = {
    info: {
      autoReset: true,
      reset() {
        Object.assign(counters, { calls: 0, triangles: 0, lines: 0, points: 0 });
      },
      render: counters,
      memory: { geometries: 4, textures: 7 },
      programs: [1, 2] as number[] | null,
    },
    render(fail = false) {
      if (this.info.autoReset) this.info.reset();
      time += 2;
      counters.calls += 3;
      counters.triangles += 100;
      counters.lines++;
      counters.points += 2;
      if (fail) throw new Error('render failed');
      return 42;
    },
  };
  return {
    renderer: result,
    now: () => time,
    advance: () => {
      time += 5;
    },
  };
}

function gpu() {
  let next = 0;
  const state = {
    supported: true,
    lost: false,
    disjoint: false,
    allocate: true,
    current: null as WebGLQuery | null,
    counterBits: 64 as unknown,
    queries: new Map<WebGLQuery, { ready: boolean; value: unknown }>(),
    deleted: [] as WebGLQuery[],
    ended: 0,
  };
  const canvas = new EventTarget();
  const context = {
    canvas,
    CURRENT_QUERY: 1,
    QUERY_RESULT_AVAILABLE: 2,
    QUERY_RESULT: 3,
    getExtension: () =>
      state.supported
        ? { TIME_ELAPSED_EXT: 4, GPU_DISJOINT_EXT: 5, QUERY_COUNTER_BITS_EXT: 6 }
        : null,
    isContextLost: () => state.lost,
    getQuery: (_target: number, parameter: number) =>
      parameter === 6 ? state.counterBits : state.current,
    createQuery: () => {
      if (!state.allocate) return null;
      const query = { id: ++next } as unknown as WebGLQuery;
      state.queries.set(query, { ready: false, value: 2_500_000 });
      return query;
    },
    beginQuery: (_target: number, query: WebGLQuery) => {
      state.current = query;
    },
    endQuery: () => {
      state.current = null;
      state.ended++;
    },
    deleteQuery: (query: WebGLQuery) => {
      state.deleted.push(query);
    },
    getParameter: () => state.disjoint,
    getQueryParameter: (query: WebGLQuery, parameter: number) => {
      const entry = state.queries.get(query)!;
      return parameter === 2 ? entry.ready : entry.value;
    },
  } as unknown as WebGL2RenderingContext;
  return {
    state,
    context,
    canvas,
    ready() {
      for (const entry of state.queries.values()) entry.ready = true;
    },
  };
}

beforeEach(() => {
  activateSilentQa(() => {}, { search: '?muted=1', markerTarget: null });
});
afterEach(_resetSilentQaForTests);

describe('render frame probe', () => {
  it('requires active silent QA before attaching either diagnostic', () => {
    _resetSilentQaForTests();
    expect(() => createRenderFrameProbe(renderer().renderer)).toThrow('active silent QA');
    expect(() => createWebGl2FrameTimer(gpu().context)).toThrow('active silent QA');
  });
  it('counts all real dispatches, preserves this, return values and counter reset outside a frame', () => {
    const f = renderer(),
      original = f.renderer.render;
    const probe = createRenderFrameProbe(f.renderer, f.now);
    expect(f.renderer.render()).toBe(42);
    probe.beginFrame();
    expect(f.renderer.render()).toBe(42);
    f.advance();
    f.renderer.render();
    expect(probe.endFrame()).toEqual({
      sequence: 1,
      dispatches: 2,
      failedDispatches: 0,
      frameCpuMs: 9,
      renderCpuMs: 4,
      calls: 6,
      triangles: 200,
      lines: 2,
      points: 4,
      geometries: 4,
      textures: 7,
      programs: 2,
    });
    expect(f.renderer.info.autoReset).toBe(true);
    f.renderer.render();
    expect(f.renderer.info.render.calls).toBe(3);
    probe.beginFrame();
    expect(probe.endFrame()).toMatchObject({
      sequence: 2,
      dispatches: 0,
      calls: 0,
      renderCpuMs: 0,
    });
    probe.dispose();
    probe.dispose();
    expect(f.renderer.render).toBe(original);
  });
  it('counts nested dispatches while measuring their CPU interval once', () => {
    const f = renderer();
    const base = f.renderer.render;
    f.renderer.render = function (nested = false): number {
      const result = base.call(this);
      if (nested) this.render(false);
      return result;
    };
    const probe = createRenderFrameProbe(f.renderer, f.now);
    probe.beginFrame();
    f.renderer.render(true);
    expect(probe.endFrame()).toMatchObject({
      dispatches: 2,
      frameCpuMs: 4,
      renderCpuMs: 4,
      calls: 6,
    });
    probe.dispose();
  });
  it('keeps render errors observable, records them and restores on abandoned frames', () => {
    const f = renderer();
    const probe = createRenderFrameProbe(f.renderer, f.now);
    probe.beginFrame();
    expect(() => f.renderer.render(true)).toThrow('render failed');
    expect(probe.endFrame()).toMatchObject({ failedDispatches: 1, renderCpuMs: 2 });
    probe.beginFrame();
    probe.dispose();
    expect(f.renderer.info.autoReset).toBe(true);
    expect(() => probe.beginFrame()).toThrow('cannot begin');
    expect(() => probe.endFrame()).toThrow('no active');
  });
  it('rejects concurrent sessions and overlapping frames, then releases ownership', () => {
    const f = renderer();
    const probe = createRenderFrameProbe(f.renderer);
    expect(() => createRenderFrameProbe(f.renderer)).toThrow('already has');
    probe.beginFrame();
    expect(() => probe.beginFrame()).toThrow('cannot begin');
    expect(probe.endFrame().frameCpuMs).toBeGreaterThanOrEqual(0);
    expect(() => probe.endFrame()).toThrow('no active');
    probe.dispose();
    createRenderFrameProbe(f.renderer).dispose();
  });
  it('preserves later wrappers and auto-reset changes and supports absent program metadata', () => {
    const f = renderer();
    f.renderer.info.autoReset = false;
    f.renderer.info.programs = null;
    const probe = createRenderFrameProbe(f.renderer, f.now);
    const wrapped = f.renderer.render;
    const later = (...args: [boolean?]) => wrapped.apply(f.renderer, args);
    f.renderer.render = later;
    probe.beginFrame();
    f.renderer.info.autoReset = true;
    expect(probe.endFrame().programs).toBeNull();
    expect(f.renderer.info.autoReset).toBe(true);
    probe.beginFrame();
    f.renderer.info.autoReset = true;
    probe.dispose();
    expect(f.renderer.render).toBe(later);
    expect(f.renderer.render()).toBe(42);
    expect(f.renderer.info.autoReset).toBe(true);
  });
  it('restores the policy observed at each frame and recovers a failed frame start', () => {
    const f = renderer();
    const probe = createRenderFrameProbe(f.renderer, f.now);
    f.renderer.info.autoReset = false;
    probe.beginFrame();
    probe.endFrame();
    expect(f.renderer.info.autoReset).toBe(false);
    f.renderer.info.autoReset = true;
    const reset = f.renderer.info.reset;
    f.renderer.info.reset = () => {
      throw new Error('reset failed');
    };
    expect(() => probe.beginFrame()).toThrow('reset failed');
    expect(f.renderer.info.autoReset).toBe(true);
    f.renderer.info.reset = reset;
    probe.beginFrame();
    probe.endFrame();
    probe.dispose();
    expect(f.renderer.info.autoReset).toBe(true);
    const badClock = createRenderFrameProbe(f.renderer, () => {
      throw new Error('clock failed');
    });
    expect(() => badClock.beginFrame()).toThrow('clock failed');
    badClock.dispose();
    expect(f.renderer.info.autoReset).toBe(true);
  });
  it('retains an originally manual reset policy on normal completion and disposal', () => {
    const f = renderer();
    f.renderer.info.autoReset = false;
    const probe = createRenderFrameProbe(f.renderer, f.now);
    probe.beginFrame();
    probe.endFrame();
    probe.dispose();
    expect(f.renderer.info.autoReset).toBe(false);
  });
});

describe('nonblocking GPU frame timer', () => {
  it('reports missing extensions and schedules no work', () => {
    const f = gpu();
    f.state.supported = false;
    const timer = createWebGl2FrameTimer(f.context);
    expect(timer.supported).toBe(false);
    expect(timer.beginFrame(1)).toBe(false);
    timer.endFrame();
    expect(timer.poll()).toEqual({ disjoint: false, samples: [] });
    timer.dispose();
    timer.dispose();
  });
  it('rejects overlapping timers on one context and releases ownership on disposal', () => {
    const f = gpu(),
      timer = createWebGl2FrameTimer(f.context);
    expect(() => createWebGl2FrameTimer(f.context)).toThrow('already has');
    timer.dispose();
    const another = createWebGl2FrameTimer(f.context);
    another.dispose();
  });
  it('reports zero-bit and malformed timer capabilities as unsupported', () => {
    for (const bits of [0, null]) {
      const f = gpu();
      f.state.counterBits = bits;
      const timer = createWebGl2FrameTimer(f.context);
      expect(timer.supported).toBe(false);
      expect(timer.beginFrame(1)).toBe(false);
      expect(timer.poll().samples).toEqual([]);
      timer.dispose();
    }
  });
  it('returns available timer results in milliseconds with original sequence identities', () => {
    const f = gpu(),
      timer = createWebGl2FrameTimer(f.context);
    expect(timer.supported).toBe(true);
    expect(timer.beginFrame(7)).toBe(true);
    expect(timer.beginFrame(8)).toBe(false);
    timer.endFrame();
    timer.endFrame();
    expect(timer.poll().samples).toEqual([]);
    timer.beginFrame(8);
    timer.endFrame();
    f.ready();
    expect(timer.poll()).toEqual({
      disjoint: false,
      samples: [
        { sequence: 7, elapsedMs: 2.5 },
        { sequence: 8, elapsedMs: 2.5 },
      ],
    });
    expect(f.state.deleted).toHaveLength(2);
    timer.dispose();
  });
  it('bounds pending query storage and rejects busy, failed and lost contexts', () => {
    const f = gpu(),
      timer = createWebGl2FrameTimer(f.context);
    f.state.current = {} as WebGLQuery;
    expect(timer.beginFrame(1)).toBe(false);
    f.state.current = null;
    f.state.allocate = false;
    expect(timer.beginFrame(1)).toBe(false);
    f.state.allocate = true;
    for (let i = 0; i < 3; i++) {
      expect(timer.beginFrame(i)).toBe(true);
      timer.endFrame();
    }
    expect(timer.beginFrame(4)).toBe(false);
    f.state.lost = true;
    expect(timer.poll().samples).toEqual([]);
    expect(f.state.deleted).toHaveLength(3);
    timer.dispose();
    expect(timer.beginFrame(5)).toBe(false);
    expect(timer.poll().samples).toEqual([]);
  });
  it('discards an active query on context loss before a later restore', () => {
    const f = gpu(),
      timer = createWebGl2FrameTimer(f.context);
    timer.beginFrame(1);
    f.state.lost = true;
    expect(timer.poll().samples).toEqual([]);
    expect(f.state.deleted).toHaveLength(1);
    f.state.lost = false;
    f.state.current = null;
    timer.endFrame();
    expect(timer.beginFrame(2)).toBe(false);
    expect(timer.poll().samples).toEqual([]);
    timer.dispose();
    const restored = createWebGl2FrameTimer(f.context);
    expect(restored.beginFrame(2)).toBe(true);
    restored.endFrame();
    f.ready();
    expect(restored.poll().samples).toEqual([{ sequence: 2, elapsedMs: 2.5 }]);
    restored.dispose();
  });
  it('requires a recreated timer if context loss is first observed at begin', () => {
    const f = gpu(),
      timer = createWebGl2FrameTimer(f.context);
    timer.beginFrame(1);
    timer.endFrame();
    f.state.lost = true;
    expect(timer.beginFrame(2)).toBe(false);
    expect(f.state.deleted).toHaveLength(1);
    f.state.lost = false;
    expect(timer.beginFrame(3)).toBe(false);
    timer.dispose();
    f.state.supported = false;
    expect(createWebGl2FrameTimer(f.context).supported).toBe(false);
  });
  it('makes context loss first observed at end terminal before a later poll', () => {
    const f = gpu(),
      timer = createWebGl2FrameTimer(f.context);
    timer.beginFrame(1);
    f.state.lost = true;
    timer.endFrame();
    f.state.lost = false;
    f.state.current = null;
    expect(timer.beginFrame(2)).toBe(false);
    expect(timer.poll().samples).toEqual([]);
    expect(f.state.deleted).toHaveLength(1);
    timer.dispose();
  });
  it('observes loss before the full-queue and idle end guards', () => {
    for (const observe of ['begin', 'end']) {
      const f = gpu(),
        timer = createWebGl2FrameTimer(f.context);
      for (let i = 0; i < 3; i++) {
        timer.beginFrame(i);
        timer.endFrame();
      }
      f.state.lost = true;
      if (observe === 'begin') expect(timer.beginFrame(4)).toBe(false);
      else timer.endFrame();
      f.state.lost = false;
      expect(timer.poll().samples).toEqual([]);
      expect(timer.beginFrame(5)).toBe(false);
      expect(f.state.deleted).toHaveLength(3);
      timer.dispose();
      timer.endFrame();
    }
  });
  it('observes a context loss event even if restoration happens between frame calls', () => {
    const f = gpu(),
      timer = createWebGl2FrameTimer(f.context);
    timer.beginFrame(1);
    f.canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(f.state.deleted).toHaveLength(1);
    expect(timer.beginFrame(2)).toBe(false);
    timer.dispose();
    const deleted = f.state.deleted.length;
    f.canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(f.state.deleted).toHaveLength(deleted);
  });
  it('invalidates pending and active measurements when the GPU becomes disjoint', () => {
    const f = gpu(),
      timer = createWebGl2FrameTimer(f.context);
    timer.beginFrame(1);
    timer.endFrame();
    timer.beginFrame(2);
    f.state.disjoint = true;
    f.ready();
    expect(timer.poll()).toEqual({ disjoint: true, samples: [] });
    expect(f.state.deleted).toHaveLength(2);
    f.state.disjoint = false;
    expect(timer.poll().samples).toEqual([]);
    timer.dispose();
  });
  it('leaves another timer alone if ownership changes and disposes its own active query', () => {
    const f = gpu(),
      timer = createWebGl2FrameTimer(f.context);
    timer.beginFrame(1);
    const foreign = {} as WebGLQuery;
    f.state.current = foreign;
    timer.endFrame();
    expect(f.state.current).toBe(foreign);
    expect(f.state.ended).toBe(0);
    f.state.current = null;
    timer.beginFrame(2);
    const dispose = timer.dispose;
    dispose();
    dispose();
    expect(f.state.current).toBeNull();
    expect(f.state.deleted).toHaveLength(2);
  });
  it('drops invalid GPU results without issuing synchronous waits', () => {
    const f = gpu(),
      timer = createWebGl2FrameTimer(f.context);
    for (let i = 0; i < 3; i++) {
      timer.beginFrame(i);
      timer.endFrame();
    }
    const entries = [...f.state.queries.values()];
    entries[0]!.value = NaN;
    entries[1]!.value = -1;
    entries[2]!.value = 0;
    f.ready();
    expect(timer.poll().samples).toEqual([{ sequence: 2, elapsedMs: 0 }]);
    for (const value of [null, false, '0']) {
      timer.beginFrame(3);
      timer.endFrame();
      [...f.state.queries.values()].at(-1)!.value = value;
      f.ready();
      expect(timer.poll().samples).toEqual([]);
    }
    timer.dispose();
  });
});
