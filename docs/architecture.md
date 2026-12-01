# Architecture

Game Harness is a small collection of composable verification primitives. It
does not own a game's tests or runtime state; it makes the boundaries around
those tests explicit and fail-closed.

## Package boundaries

| Entry point              | Responsibility                                                                  | Required peer                          |
| ------------------------ | ------------------------------------------------------------------------------- | -------------------------------------- |
| package root             | Lighthouse policy, release ladder, visual battery                               | None                                   |
| `/chromium`              | Renderer, mandatory mute launch profile, hardware GPU admission                 | None                                   |
| `/playwright/xvfb-setup` | `globalSetup` that starts Xvfb on Linux, no-op elsewhere                        | None                                   |
| `/silent-qa`             | Application-side runtime mute request and readiness marker                      | None                                   |
| `/render-probe`          | Caller-bracketed renderer counters, CPU dispatch time and optional WebGL2 timer | None                                   |
| `/playwright`            | Device tiers, isolated ports, preview server, silent navigation                 | `@playwright/test`                     |
| `/production-runtime`    | Fresh server/browser lifecycle and runtime evidence                             | `@playwright/test`                     |
| `/vitest`                | Vitest Browser Mode configuration                                               | `vitest`, `@vitest/browser-playwright` |
| `/lighthouse`            | Immutable Lighthouse CI presets                                                 | None                                   |
| `/release-ladder`        | Ordered sync/async verification steps                                           | None                                   |
| `/visual-battery`        | Deterministic screenshot baseline orchestration                                 | None                                   |
| `/subject-capture`       | One subject to transparent PNGs at fixed sizes, SwiftShader                     | `@playwright/test`                     |
| `/subject-pictures`      | Subject source hashes and the picture staleness check                           | None                                   |
| `/touch`                 | Scripted tap, double tap, press-drag, hold, second finger                       | None                                   |
| `/android-webview`       | `adb` forward to a debuggable WebView's DevTools endpoint                       | None (`adb` on the host)               |

The root deliberately does not re-export Playwright or Vitest integrations. A
consumer that needs only peer-free utilities therefore never loads or installs
either framework.

## Runtime evidence flow

1. `verifyProductionRuntime()` validates the URL, callbacks, server identity,
   and lifecycle limits before starting external work.
2. When a server is configured, its readiness URL must be unreachable first.
   The command is spawned directly with an argument array and must bind with
   strict-port behavior.
3. A fresh browser launches with the selected renderer profile, the
   anti-throttling switches, and exactly one final `--mute-audio` argument.
4. Local-storage sentinels and optional observational WebGL context lifecycle
   recording are installed before application code.
5. `openSilentGame()` adds the runtime-only mute query and waits for the
   application readiness marker.
6. The consumer's `assertReady` proves game identity and primary UI. An optional
   `assertSilentState` proves engine-specific mute state.
7. Console errors, page errors, failed requests, HTTP errors, and sentinel
   mutations fail the verification. Hardware preflights can retain explicit
   canvas/context diagnostics and context lifecycle events without weakening
   renderer policy.
8. Browser and owned server resources are closed on success or failure.

The browser launch argument is defense in depth. The application marker is the
primary proof that its own audio graph was muted before test interaction. The
mute adapter never changes the player's persisted preference.

## Visual baseline ownership

`runVisualBattery()` owns one canonical baseline directory. It discovers
top-level `*.browser.test.ts` and `*.browser.test.tsx` files deterministically,
runs selected harnesses in direct child processes, requires at least one PNG,
and asks Git for scoped status with argument arrays rather than shell commands.

Update mode reports reviewed changes. CI mode also refuses a dirty starting
state and fails on any resulting drift. Modified PNGs are decoded with pngjs;
dimensions must match, and every pixel whose maximum RGBA channel delta exceeds
`maxChannelDelta` (default 2) counts toward `maxDifferentPixelRatio` (default 0).
Accepted renders are restored to committed bytes. New/deleted or unreadable
baselines remain drift. Renderer-specific output belongs in a separate profile
when the difference exceeds rasterization noise.

## Configuration philosophy

Factories provide production-minded defaults and validate inputs at the public
boundary. Callers can override Playwright and browser-provider details, but the
silence guard is re-applied after merges. Values that would produce ambiguous
or empty verification—invalid ports, missing device tiers, empty browser
matrices, malformed URLs, zero Lighthouse runs, or zero screenshots—fail early
with actionable errors.

## Build and distribution

TypeScript emits independent ESM, CommonJS, and declaration trees. A nested
`dist/cjs/package.json` marks the CommonJS output without changing the package's
top-level ESM identity. Optional peers keep install boundaries narrow. Release
validation then checks:

- formatting, linting, strict types, and 100% reusable-library source coverage
  (the two-line executable adapter is exercised through packed CLI smoke tests);
- both JavaScript module formats and declarations;
- package metadata and resolution through `publint` and
  `@arethetypeswrong/cli`;
- clean tarball consumers for root, Playwright, production runtime, Vitest, and
  CLI entry points;
- Linux, macOS, and Windows build/test portability in CI.

## Render frame diagnostics

`game-harness/render-probe` has no Three, React, Playwright or Node runtime import.
`createRenderFrameProbe(renderer)` accepts a structural renderer adapter and
requires an already successful `activateSilentQa` call from the same module format.
Its optional second argument supplies a clock for deterministic tests.

Call `beginFrame()` immediately before the existing frame work and `endFrame()`
after all its existing draws. The probe schedules no frames. For React Three Fiber,
use the existing `addEffect` and `addAfterEffect` boundaries and unsubscribe on
cleanup. A positive-priority `useFrame` callback takes over the render loop and
would change the workload under measurement. Keep that scheduling owned by the game.

Three resets its render counters for each `render()` by default. High-quality
post-processing can invoke it many times within one displayed frame. The probe
sets `info.autoReset` false during the measured frame, resets once at its start,
and reports all calls, triangles, lines and points together. It also records the
number of renderer dispatches, failed dispatches, CPU elapsed time for the whole
bracket and CPU time inside the render calls. Nested dispatches count individually,
while their overlapping CPU spans count once. Geometry, texture and program counts
are resource counts. They do not express bytes or GPU execution time.

The frame caller owns storage. Summarize measurements in bounded arrays or rolling
histograms and serialize after the measurement window. CPU spans include JavaScript
and driver submission work, while browser frame intervals include display scheduling.
Record the exact build, device, real framebuffer, shadow allocation, quality and pose
with every run. Capture a probe-disabled control to measure diagnostic overhead.

A second probe on the same renderer is rejected before mutation. Independent
renderers can be measured separately. An unfinished frame can be abandoned through
`dispose()`, which is idempotent. Renderer errors propagate to the caller and are
counted when the frame ends. Cleanup restores the original render function only if
it still owns that function and preserves a wrapper attached later. The later
wrapper can continue forwarding through the now-inactive probe. Counter ownership
is exclusive while a measured frame is active. Remove the frame hooks before
cleanup, and use a `finally` path when the enclosing frame can throw.

`createWebGl2FrameTimer(context)` is an independent optional diagnostic. Its
`supported` field requires `EXT_disjoint_timer_query_webgl2` with a positive
TIME_ELAPSED counter-bit count. A zero-bit timer cannot provide a measurement. Call
`beginFrame(sequence)` near the first real draw and `endFrame()` after the final
submission. Poll only in a later browser turn. Results retain their sequence IDs
and convert the WebGL nanosecond result to milliseconds. The elapsed GPU interval
covers all work and idle gaps between the query boundaries. It cannot attribute
cost to an individual pass without a separate isolated measurement.

A context admits one live timer from this module. Its disjoint flag is shared
context state, so exclude other profilers that read that flag during the session.
Missing or zero-bit extensions, active foreign queries, lost contexts and three outstanding
results cause `beginFrame` to return false. `poll()` checks availability without
waiting. Disjoint state invalidates all pending and active measurements, and context
loss drops outstanding handles. The timer also listens for the canvas context-loss
event so a loss and restore between frame calls cannot revive its old extension.
A context loss makes that timer terminal. Dispose it and recreate the timer
after context restoration so the extension is reacquired. Disposal closes only the query it still owns and deletes its handles.
Every activation requires silent QA. These diagnostics change no player settings or
persistence. [Khronos WebGL2 timer specification](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/)
