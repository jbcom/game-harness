# Changelog

All notable changes are recorded here. Releases follow
[Semantic Versioning](https://semver.org/) and are generated from Conventional
Commits by release-please.

## [1.8.0](https://github.com/jbcom/game-harness/compare/game-harness-v1.7.1...game-harness-v1.8.0) (2026-12-01)


### Features

* add silent renderer frame and GPU timing probes ([16b760d](https://github.com/jbcom/game-harness/commit/16b760ddd0228dd61b7d1687d30dda05f1c87821))

## [1.7.1](https://github.com/jbcom/game-harness/compare/game-harness-v1.7.0...game-harness-v1.7.1) (2026-11-24)


### Bug Fixes

* **deps:** override vulnerable transitive docs-toolchain packages ([70d7079](https://github.com/jbcom/game-harness/commit/70d70791c6379c3622e47c2b5705d504779c2ae2))
* **deps:** override vulnerable transitive docs-toolchain packages ([d87ace9](https://github.com/jbcom/game-harness/commit/d87ace97a18dfaa359775f1a03738d24dac2a4ea))

## [1.7.0](https://github.com/jbcom/game-harness/compare/game-harness-v1.6.0...game-harness-v1.7.0) (2026-11-24)


### Features

* subject pictures and scripted touch for browser and Android WebView runs ([b738bda](https://github.com/jbcom/game-harness/commit/b738bda320871d21952f7a15de5e10e972c9581a))
* **subject-capture:** render one subject to transparent PNGs and check them for staleness ([fe9ba3a](https://github.com/jbcom/game-harness/commit/fe9ba3a82eb5ae93742751ebf9156227d612b027))
* **touch:** scripted tap, double tap, press-drag and hold for browser and Android WebView runs ([9b28096](https://github.com/jbcom/game-harness/commit/9b28096993d8577eb956c669ca075b4f322313c3))


### Bug Fixes

* **chromium:** software renderer profile presents a blank white page ([d074543](https://github.com/jbcom/game-harness/commit/d07454334963256593dafc64bc1a1ea9ddf4bad1))
* **subject-capture:** keep recovery copies when restoring a failed publish fails ([352a5a3](https://github.com/jbcom/game-harness/commit/352a5a3dba9196814cc118daf5715ef2e43bc4a0))
* **subject-pictures:** order subjects with an explicit code-unit comparator ([1d4eb2f](https://github.com/jbcom/game-harness/commit/1d4eb2f405d4df876c29090720dc86e44b919c18))
* **touch,android-webview,subject-capture:** harden failure paths found in review ([b3f959b](https://github.com/jbcom/game-harness/commit/b3f959bb77b4155afb4c8be17493275c9dc6def7))
* **touch:** close waits for a running operation; a failed start leaves no ghost finger ([a62b4b8](https://github.com/jbcom/game-harness/commit/a62b4b8f31e04c6fe28b83a1b16e939c38f7dd89))

## [1.6.0](https://github.com/jbcom/game-harness/compare/game-harness-v1.5.0...game-harness-v1.6.0) (2026-11-24)


### Features

* admit hardware GPU runs from the env contract and ship an Xvfb globalSetup ([9264d42](https://github.com/jbcom/game-harness/commit/9264d42a2d077c9dee22a8702c61c24a9c709747))
* **chromium:** admit hardware GPU runs from the heavy-slot env contract ([ebc9d9b](https://github.com/jbcom/game-harness/commit/ebc9d9b0b9eae240a2ffd234679ba15e8a891efd)), closes [#56](https://github.com/jbcom/game-harness/issues/56)
* **playwright:** ship a platform-aware Xvfb globalSetup ([5c679cb](https://github.com/jbcom/game-harness/commit/5c679cbac7f533079fb14f62d197a3097f032a90)), closes [#56](https://github.com/jbcom/game-harness/issues/56)


### Bug Fixes

* **deps:** update the transitive handlebars to 4.7.10 ([1d868de](https://github.com/jbcom/game-harness/commit/1d868de22e2ddab7982b41a0faab8c258a0a7471))
* **deps:** update the transitive handlebars to 4.7.10 ([2f6b142](https://github.com/jbcom/game-harness/commit/2f6b142b860779518aee2fa5540e60107f9207cd))

## [1.5.0](https://github.com/jbcom/game-harness/compare/game-harness-v1.4.0...game-harness-v1.5.0) (2026-10-16)


### Features

* **silent-qa:** resolve explicit native launch mute before bootstrap ([ea36447](https://github.com/jbcom/game-harness/commit/ea364471890bd526af49ff51fc7bac793c208c59))
* **silent-qa:** resolve native launch mute before bootstrap ([a2d9366](https://github.com/jbcom/game-harness/commit/a2d9366b4091b4cb37b8466e60078abb83d4eb8f))


### Bug Fixes

* **silent-qa:** preserve browser query bytes when adding native mute ([15cc119](https://github.com/jbcom/game-harness/commit/15cc119fea153e9e9139c9a53cb181062da957cb))

## [1.4.0](https://github.com/jbcom/game-harness/compare/game-harness-v1.3.0...game-harness-v1.4.0) (2026-10-11)


### Features

* **runtime:** retain WebGL preflight diagnostics ([ebc957c](https://github.com/jbcom/game-harness/commit/ebc957c4ee1b2afd7ef943dcd38e815a43d325a7))
* **runtime:** retain WebGL preflight diagnostics ([8ec8759](https://github.com/jbcom/game-harness/commit/8ec87596ff49833b24f20b1500614e6a18a9a72b))


### Bug Fixes

* **runtime:** fail closed on consumed GL errors ([734d563](https://github.com/jbcom/game-harness/commit/734d5635cb5567eea1d34fe446b49695104532ca))
* **runtime:** preserve diagnostic failure context ([7e135d0](https://github.com/jbcom/game-harness/commit/7e135d0cd6c0c48440a3d7700f5b40052c0d0151))
* **runtime:** retain owned WebGL preflight diagnostics ([0b067aa](https://github.com/jbcom/game-harness/commit/0b067aadacef75166dc3c67057bcd2e06ed2765d))
* **runtime:** retain preflight failures ([25067d4](https://github.com/jbcom/game-harness/commit/25067d4b2473854fbe3a87c66d79e25d1b0dde36))

## [1.3.0](https://github.com/jbcom/game-harness/compare/game-harness-v1.2.0...game-harness-v1.3.0) (2026-10-10)


### Features

* **chromium:** add the macos-hardware-metal gpu mode ([008f277](https://github.com/jbcom/game-harness/commit/008f2770886e73a2d323b65bb3f6373ea21be426))

## [1.2.0](https://github.com/jbcom/game-harness/compare/game-harness-v1.1.2...game-harness-v1.2.0) (2026-10-10)


### Features

* **vitest:** pass the browser server's api, custom commands, failure screenshots and isolation through ([29c6d2d](https://github.com/jbcom/game-harness/commit/29c6d2dbaf099b7dcdf8a9cd2b1ffa621e9d9059))

## [1.1.2](https://github.com/jbcom/game-harness/compare/game-harness-v1.1.1...game-harness-v1.1.2) (2026-10-07)


### Bug Fixes

* declare maintained Node support and standardize CI gates ([86b5dae](https://github.com/jbcom/game-harness/commit/86b5daea84d5680b2a1252e4f4d3dfbccb2754db))
* declare the supported Node lines and test each in CI ([3454eb6](https://github.com/jbcom/game-harness/commit/3454eb6b13c55593ff12eba1f4ff78edaf51f8f6))

## [1.1.1](https://github.com/jbcom/game-harness/compare/game-harness-v1.1.0...game-harness-v1.1.1) (2026-10-07)


### Bug Fixes

* **visual-battery:** tolerate rasterization noise while failing real drift ([e2ef323](https://github.com/jbcom/game-harness/commit/e2ef323643dc6b09a4991489f579f068c915d078))

## [1.1.0](https://github.com/jbcom/game-harness/compare/game-harness-v1.0.0...game-harness-v1.1.0) (2026-10-07)


### Features

* accept Vitest 5 as a peer alongside Vitest 4 ([5d7a86c](https://github.com/jbcom/game-harness/commit/5d7a86c9e0b393e5e00818f89b03160cdd2c7370))
* **chromium:** keep background and occluded windows on schedule ([ba72078](https://github.com/jbcom/game-harness/commit/ba72078f8d3af5151d63e331eb84253213ac3a08))
* converge test-harness into game-harness and keep background windows on schedule ([b5295f9](https://github.com/jbcom/game-harness/commit/b5295f9c6fa421198e171b95358f19459a6f5f99))
* export VisualBatteryCommand from the package root ([ca6dd88](https://github.com/jbcom/game-harness/commit/ca6dd884935bd91ae811168a88e5a8bbbda0629c))


### Bug Fixes

* harden release package install ([c74160d](https://github.com/jbcom/game-harness/commit/c74160dc78d43811c94c8249fae40ab9e6bb8632))
* publish releases from cd workflow ([f6f3b3e](https://github.com/jbcom/game-harness/commit/f6f3b3e5ac1ab8cf3670fb47cb98523f1ce4d1be))
* publish releases from cd workflow ([c7560ac](https://github.com/jbcom/game-harness/commit/c7560ac921b20ef706f761c14955088bfd07a7f7))

## [1.0.0](https://github.com/jbcom/game-harness/compare/game-harness-v0.5.0...game-harness-v1.0.0) (2026-08-24)


### ⚠ BREAKING CHANGES

* publish unscoped game-harness package

### Features

* publish unscoped game-harness package ([db71974](https://github.com/jbcom/game-harness/commit/db71974fb5082ae6fb8870016f004338d85a3bc9))


### Bug Fixes

* use bound SonarQube Cloud analysis ([914a271](https://github.com/jbcom/game-harness/commit/914a271d70b95df816fca3f8366a8670a39a6f7d))

## [0.5.0](https://github.com/jbcom/game-harness/compare/game-harness-v0.4.3...game-harness-v0.5.0) (2026-08-24)


### Features

* complete production-ready OSS release ([90ed8e9](https://github.com/jbcom/game-harness/commit/90ed8e9939c6a176c686a068ab03fe3378d7fee8))
* **docs:** migrate site to Sourcey ([06d8beb](https://github.com/jbcom/game-harness/commit/06d8beb87581c1bed77c0ad8e25c31c10f6faae8))
* **docs:** scaffold Astro + Starlight documentation site ([76eb557](https://github.com/jbcom/game-harness/commit/76eb557aaf0ebc548a8c7a4a21f4eb9eef769910))
* harden release proof and production runtime verification ([#9](https://github.com/jbcom/game-harness/issues/9)) ([b0b8659](https://github.com/jbcom/game-harness/commit/b0b8659cb78c0faeaf3ceb6f72a770fd43894fe3))
* **persistence:** align Capacitor 8.5 and release contracts ([#41](https://github.com/jbcom/game-harness/issues/41)) ([f49f6bf](https://github.com/jbcom/game-harness/commit/f49f6bf1b2ec340a980d5f791de19827afa14598))
* publish game-harness as a production-ready OSS package ([02e50b1](https://github.com/jbcom/game-harness/commit/02e50b1567700e7873c627977233fd4ed76eb6bd))
* **test-harness:** extract vitest-browser+playwright+visual-battery harness to @arcade-cabinet/test-harness ([#1](https://github.com/jbcom/game-harness/issues/1)) ([1609226](https://github.com/jbcom/game-harness/commit/1609226b0f6e464abf0ca2e6cea51bf7e18dcac2))
* **test-harness:** isolate concurrent Playwright ports ([5703743](https://github.com/jbcom/game-harness/commit/57037437427c03247142e1c81ee5c09fe87733d8))
* **test-harness:** share silent QA runtime adapter ([#15](https://github.com/jbcom/game-harness/issues/15)) ([78f1b23](https://github.com/jbcom/game-harness/commit/78f1b233ea705b58ca1f2b9f309eb9810d791dab))
* **test-harness:** standardize headed hardware WebGL proof ([#12](https://github.com/jbcom/game-harness/issues/12)) ([ebd1eca](https://github.com/jbcom/game-harness/commit/ebd1ecaac9e606d63d7a4f4cfdb2315390fedc6a))


### Bug Fixes

* address CodeRabbit review findings on PR [#1](https://github.com/jbcom/game-harness/issues/1) ([a82790c](https://github.com/jbcom/game-harness/commit/a82790c80ef5034987ff9c2edd1c48520c6dc404))
* **ci:** keep browser evidence deterministic ([6e2f889](https://github.com/jbcom/game-harness/commit/6e2f889f6dde4e3e20c94a74b4c920ac941e1c27))
* harden portable harness execution ([0d84800](https://github.com/jbcom/game-harness/commit/0d848001e0ba4c82ab1ef9af5c7db4c3a9b3ee47))
* harden visual and base-path validation ([682061f](https://github.com/jbcom/game-harness/commit/682061fa331c3c72ffcefa70208d845636c56ba5))
* make release checks portable ([4d3a4c7](https://github.com/jbcom/game-harness/commit/4d3a4c7f6fb2bdf6613c093fbc517ea009941a60))
* remove leading ./ from bin paths, npm publish silently strips it ([162d687](https://github.com/jbcom/game-harness/commit/162d687b97a42663026c3d5e79e25dc18e4bba37))
* require named repository policy gates ([ba23f17](https://github.com/jbcom/game-harness/commit/ba23f17595fb6f402342dbc77452043f85e96dd4))
* require named repository policy gates ([23922f8](https://github.com/jbcom/game-harness/commit/23922f8d1f2517d15103a423cdee3b2627759a7d))
* resolve release review findings ([c76b4ec](https://github.com/jbcom/game-harness/commit/c76b4ec64b211d0cf69ba5939b3dfa8c1c48b959))
* split release.yml into release-please + cd workflows, fix npm token secret ([83ca25d](https://github.com/jbcom/game-harness/commit/83ca25d91d62eb085e06340030a8dfe30fc735db))
* **test-harness:** gate deterministic canvas baselines ([8cd458a](https://github.com/jbcom/game-harness/commit/8cd458adf583733da7a04a29f08d05772f73015c))
* **test-harness:** harden 0.4.3 release proof ([#49](https://github.com/jbcom/game-harness/issues/49)) ([4fae4c6](https://github.com/jbcom/game-harness/commit/4fae4c653c85bb7161ee60e2d15a74d72b5c04a7))
* **test-harness:** isolate WebGL visual baselines ([48d02bb](https://github.com/jbcom/game-harness/commit/48d02bb87cef8e09bf1f3a074ee5cae5ff2a2ed3))
* **test-harness:** keep cleanup guard outside finally ([29d23e8](https://github.com/jbcom/game-harness/commit/29d23e8e2c298f563cbcb85f350288a8b1fc80cb))
* **test-harness:** make framework peers entrypoint-optional ([#4](https://github.com/jbcom/game-harness/issues/4)) ([cfc726a](https://github.com/jbcom/game-harness/commit/cfc726a0dc8e33d263f40c46e128e6f11ee90ed0))
* **test-harness:** ship a workspace-safe visual battery CLI ([71b90f3](https://github.com/jbcom/game-harness/commit/71b90f30f51f9915fbd2e4a57faad915177e5f1d))
* the release verifier was genuinely broken, plus package.json metadata ([6dc40ef](https://github.com/jbcom/game-harness/commit/6dc40effb60dbbcb48f300fee2079040789fe22c))
* validate Sourcey output and visual cwd ([2ddbcd9](https://github.com/jbcom/game-harness/commit/2ddbcd9edd77f142580cbe8cda58a66bb2ffd97c))

## 0.4.3 - 2026-08-24

### Added

- Initial standalone public package for browser-game verification.
- Peer-isolated Playwright and Vitest Browser Mode configuration entry points.
- Fail-closed silent-QA, production-runtime, visual-regression, Lighthouse, and
  release-ladder primitives.
