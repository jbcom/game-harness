---
title: Entry points
description: The full map of Game Harness subpath exports and their required peers.
---

Import only the entry point a game uses:

- `game-harness/playwright` for Playwright projects and strict
  preview-server configuration; install `@playwright/test`.
- `game-harness/playwright/xvfb-setup` for a peer-free Playwright
  `globalSetup` that starts Xvfb on Linux and does nothing elsewhere.
- `game-harness/silent-qa` for a peer-free,
  audio-engine-agnostic application-side runtime mute adapter.
- `game-harness/production-runtime` for a fresh, silent
  production-artifact or exact-live boot; install `@playwright/test`.
- `game-harness/chromium` for peer-free Chromium renderer and
  silence launch profiles.
- `game-harness/vitest` for Vitest Browser Mode; install
  `vitest` and `@vitest/browser-playwright`.
- `game-harness/subject-capture` to render one subject to transparent PNGs
  with the software renderer; install `@playwright/test`.
- `game-harness/touch` for scripted tap, double tap, press-drag and hold
  as real touch events, and `/android-webview` to reach a debuggable Android
  WebView with the same driver; both are peer-free (`adb` on the host).
- `game-harness`, `/lighthouse`, `/release-ladder`, `/visual-battery`, and
  `/subject-pictures` for peer-free verification utilities.

Framework peers are intentionally optional at install time and are never
loaded by the package root.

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

The production-runtime entry point depends on the Playwright entry point
because it composes `openSilentGame()` into a fresh-browser lifecycle; no
dependency points back toward the root. See the [Architecture reference](/game-harness/reference/architecture/)
for the complete module map and runtime-verification sequence.
