import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Builds an env object for a clean, credential-free npm invocation: HOME
 * points at an empty scratch directory (no ambient .npmrc, no cached auth)
 * and NPM_CONFIG_USERCONFIG pins npm at the supplied anonymous .npmrc.
 */
function createAnonymousEnvironment({ home, userConfig }) {
  mkdirSync(home, { recursive: true });
  return {
    ...process.env,
    HOME: home,
    USERPROFILE: home,
    NPM_CONFIG_USERCONFIG: userConfig,
    npm_config_userconfig: userConfig,
  };
}

const packageDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const packageManifest = JSON.parse(readFileSync(join(packageDir, 'package.json'), 'utf8'));
const packageName = packageManifest.name;
// The Vitest peer range spans two majors; the Vitest-consumer smoke runs once
// per supported major (default: the oldest supported, 4.1.10).
const consumerVitestVersion = process.env.GAME_HARNESS_CONSUMER_VITEST ?? '4.1.10';
const packagePathSegments = packageName.split('/');
const escapedPackageName = packageName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const scratchPrefix = join(tmpdir(), 'game-harness-');
const scratchDir = mkdtempSync(scratchPrefix);
if (!scratchDir.startsWith(scratchPrefix)) {
  throw new Error(`refusing to clean unexpected scratch path: ${scratchDir}`);
}
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const binSuffix = process.platform === 'win32' ? '.cmd' : '';
const anonymousConfig = join(scratchDir, 'anonymous.npmrc');
writeFileSync(
  anonymousConfig,
  ['registry=https://registry.npmjs.org/', 'audit=false', 'fund=false', ''].join('\n'),
);
const npmEnvironment = createAnonymousEnvironment({
  home: join(scratchDir, 'home'),
  userConfig: anonymousConfig,
});

function run(command, args, cwd) {
  execFileSync(command, args, {
    cwd,
    stdio: 'inherit',
    env: npmEnvironment,
  });
}

function createConsumer(name) {
  const directory = join(scratchDir, name);
  mkdirSync(directory);
  writeFileSync(
    join(directory, 'package.json'),
    `${JSON.stringify({ name, private: true, version: '0.0.0' }, null, 2)}\n`,
  );
  return directory;
}

function assertMissing(directory, packagePath) {
  const installedPath = join(directory, 'node_modules', ...packagePath.split('/'));
  if (existsSync(installedPath)) {
    throw new Error(`unexpected framework peer installed: ${packagePath}`);
  }
}

try {
  const npmVersion = execFileSync(npmCommand, ['--version'], {
    cwd: packageDir,
    encoding: 'utf8',
    env: npmEnvironment,
  }).trim();
  const npmMajor = Number.parseInt(npmVersion.split('.')[0], 10);
  // A floor, not an exact pin: the supported Node range (engines.node)
  // spans several LTS lines, each bundling a different npm. What this test
  // actually protects is modern, workspace-safe `npm pack`/`npm install`
  // behavior, which npm 10+ (Node 22's bundled version) already provides.
  if (!Number.isInteger(npmMajor) || npmMajor < 10) {
    throw new Error(`package verifier requires npm >=10, got ${npmVersion}`);
  }

  run(npmCommand, ['pack', '--pack-destination', scratchDir], packageDir);
  const tarball = readdirSync(scratchDir).find((entry) => entry.endsWith('.tgz'));
  if (!tarball) throw new Error('npm pack did not produce a tarball');
  // npm derives the tarball name from the package name: a leading @scope/ is
  // flattened to scope- and the slash dropped, matching `npm pack`'s own rule.
  const tarballStem = packageManifest.name.replace(/^@/, '').replace('/', '-');
  const expectedTarball = `${tarballStem}-${packageManifest.version}.tgz`;
  if (tarball !== expectedTarball) {
    throw new Error(`npm pack produced ${tarball}, expected ${expectedTarball}`);
  }
  const tarballPath = join(scratchDir, tarball);
  const registryConsumerSource = process.env.TEST_HARNESS_CONSUMER_SOURCE;
  if (
    registryConsumerSource &&
    !new RegExp(`^${escapedPackageName}@\\d+\\.\\d+\\.\\d+(?:-[0-9A-Za-z.-]+)?$`).test(
      registryConsumerSource,
    )
  ) {
    throw new Error(`TEST_HARNESS_CONSUMER_SOURCE must be an exact ${packageName} package spec`);
  }
  const consumerSource = registryConsumerSource ?? tarballPath;

  const rootConsumer = createConsumer('peer-free-root-consumer');
  run(npmCommand, ['install', consumerSource, '--ignore-scripts'], rootConsumer);
  const installedLicense = readFileSync(
    join(rootConsumer, 'node_modules', ...packagePathSegments, 'LICENSE'),
    'utf8',
  );
  if (!installedLicense.includes('Copyright (c) 2026 Jon Bogaty')) {
    throw new Error('installed package-local LICENSE is missing the expected copyright');
  }
  assertMissing(rootConsumer, '@playwright/test');
  assertMissing(rootConsumer, 'vitest');
  assertMissing(rootConsumer, '@vitest/browser-playwright');
  run(
    process.execPath,
    [
      '-e',
      "const h=require('game-harness'); if(typeof h.verifyReleaseLadder!=='function'||'definePlaywrightConfig'in h||'defineBrowserTestConfig'in h)throw new Error('invalid CJS root')",
    ],
    rootConsumer,
  );
  run(
    process.execPath,
    [
      '-e',
      "const h=require('game-harness/chromium'); const p=h.createChromiumLaunchProfile({gpuMode:'software'}); if(p.args.at(-1)!=='--mute-audio'||!p.args.includes('--use-angle=swiftshader'))throw new Error('invalid CJS Chromium entry')",
    ],
    rootConsumer,
  );
  run(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "const h=await import('game-harness/chromium'); const p=h.createChromiumLaunchProfile({gpuMode:'linux-hardware-vulkan'}); if(p.env.EGL_PLATFORM!=='surfaceless'||p.args.at(-1)!=='--mute-audio')throw new Error('invalid ESM Chromium entry')",
    ],
    rootConsumer,
  );
  run(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "const h=await import('game-harness'); if(typeof h.lighthouseAssertions!=='function'||'definePlaywrightConfig'in h||'defineBrowserTestConfig'in h)throw new Error('invalid ESM root')",
    ],
    rootConsumer,
  );
  for (const moduleMode of ['commonjs', 'module']) {
    const load = (specifier) =>
      moduleMode === 'module' ? `await import('${specifier}')` : `require('${specifier}')`;
    const hardwareEnv = "{HEAVY_BROWSER_GPU:'macos-hardware-metal',HEAVY_BROWSER_MUTE:'1'}";
    run(
      process.execPath,
      [
        ...(moduleMode === 'module' ? ['--input-type=module'] : []),
        '-e',
        `(async()=>{const c=${load('game-harness/chromium')};const x=${load('game-harness/playwright/xvfb-setup')};const env=${hardwareEnv};let refused=false;try{c.admittedGpuMode({env:{...env,HEAVY_BROWSER_MUTE:'0'},platform:'darwin'})}catch{refused=true}if(c.admittedGpuMode({env,platform:'darwin'})!=='macos-hardware-metal'||!refused)throw new Error('invalid admittedGpuMode');if(typeof x.default!=='function'||typeof x.createXvfbGlobalSetup!=='function'||await x.setupXvfb({platform:'darwin'})!==undefined)throw new Error('invalid Xvfb entry')})()`,
      ],
      rootConsumer,
    );
  }
  run(
    process.execPath,
    [
      '-e',
      "const h=require('game-harness/silent-qa'); const events=[]; const active=h.activateSilentQa(()=>events.push('mute'),{search:'?muted=1',markerTarget:{setAttribute:(name,value)=>events.push(name+'='+value)}}); if(!active||events.join(',')!=='mute,data-audio-mode=muted-test'||!h.isSilentQaActive())throw new Error('invalid CJS silent-QA entry')",
    ],
    rootConsumer,
  );
  run(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "const h=await import('game-harness/silent-qa'); const events=[]; const active=h.activateSilentQa(()=>events.push('mute'),{search:'?muted=1',markerTarget:{setAttribute:(name,value)=>events.push(name+'='+value)}}); if(!active||events.join(',')!=='mute,data-audio-mode=muted-test'||!h.isSilentQaActive())throw new Error('invalid ESM silent-QA entry')",
    ],
    rootConsumer,
  );
  for (const moduleMode of ['commonjs', 'module']) {
    const load =
      moduleMode === 'module'
        ? "await import('game-harness/silent-qa')"
        : "require('game-harness/silent-qa')";
    run(
      process.execPath,
      [
        ...(moduleMode === 'module' ? ['--input-type=module'] : []),
        '-e',
        `(async()=>{const h=${load};const search=await h.resolveSilentQaSearch({search:'?seed=real',nativeLaunch:{readUrl:async()=> 'example://qa/?muted=0&progress=999',accepts:u=>u.protocol==='example:'&&u.hostname==='qa'}});if(search!=='?seed=real&muted=1'||h.isSilentQaActive())throw new Error('invalid peer-free native silent launch')})()`,
      ],
      rootConsumer,
    );
  }
  for (const moduleMode of ['commonjs', 'module']) {
    const load = (specifier) =>
      moduleMode === 'module' ? `await import('${specifier}')` : `require('${specifier}')`;
    run(
      process.execPath,
      [
        ...(moduleMode === 'module' ? ['--input-type=module'] : []),
        '-e',
        `(async()=>{for(const h of [${load('game-harness/subject-pictures')},${load('game-harness')}]){const a=h.hashSubjectSources([{path:'a.ts',bytes:'x'}]);const b=h.hashSubjectSources([{path:'a.ts',bytes:'y'}]);const c=h.checkSubjectPictures([],{sourceHashes:{shovel:a}});if(a===b||c.ok||c.problems[0].kind!=='missing-record'||typeof h.assertSubjectPicturesFresh!=='function')throw new Error('invalid subject-pictures entry')}})()`,
      ],
      rootConsumer,
    );
  }
  for (const moduleMode of ['commonjs', 'module']) {
    const load = (specifier) =>
      moduleMode === 'module' ? `await import('${specifier}')` : `require('${specifier}')`;
    run(
      process.execPath,
      [
        ...(moduleMode === 'module' ? ['--input-type=module'] : []),
        '-e',
        `(async()=>{const t=${load('game-harness/touch')};const a=${load('game-harness/android-webview')};const sent=[];const touch=await t.createScriptedTouch({send:async(m,p)=>{if(m==='Runtime.evaluate')return{result:{value:{touchPoints:1,now:Date.now()}}};sent.push(p.type);return{}}});await touch.tap({x:1,y:2},{pressMs:0});await touch.close();let refused=false;try{await a.forwardAndroidWebView({appId:'not valid'})}catch(e){refused=e instanceof a.AndroidWebViewError}if(sent.join()!=='touchStart,touchEnd'||!refused||typeof t.ScriptedTouchError!=='function')throw new Error('invalid touch entries')})()`,
      ],
      rootConsumer,
    );
  }
  for (const moduleMode of ['commonjs', 'module']) {
    const load = (specifier) =>
      moduleMode === 'module' ? `await import('${specifier}')` : `require('${specifier}')`;
    run(
      process.execPath,
      [
        ...(moduleMode === 'module' ? ['--input-type=module'] : []),
        '-e',
        `(async()=>{const h=${load('game-harness/render-probe')};let refused=false;try{h.createRenderFrameProbe({})}catch(e){refused=/active silent QA/.test(e.message)}if(!refused||typeof h.createWebGl2FrameTimer!=='function')throw new Error('invalid peer-free render probe')})()`,
      ],
      rootConsumer,
    );
  }
  run(
    join(rootConsumer, 'node_modules', '.bin', `game-harness-visual-battery${binSuffix}`),
    ['--help'],
    rootConsumer,
  );
  run(
    join(rootConsumer, 'node_modules', '.bin', `test-harness-visual-battery${binSuffix}`),
    ['--help'],
    rootConsumer,
  );

  const playwrightConsumer = createConsumer('playwright-only-consumer');
  run(
    npmCommand,
    ['install', consumerSource, '@playwright/test@1.62.1', '--ignore-scripts'],
    playwrightConsumer,
  );
  run(
    process.execPath,
    [
      '-e',
      "const h=require('game-harness/production-runtime'); (async()=>{if(typeof h.verifyProductionRuntime!=='function'||typeof h.findAvailableProductionPort!=='function'||typeof h.ProductionRuntimeVerificationError!=='function'||typeof h.requireHardwareWebGL!=='function')throw new Error('invalid CJS production-runtime entry'); const [a,b]=await Promise.all([h.findAvailableProductionPort(),h.findAvailableProductionPort()]); if(!Number.isInteger(a)||a<1||a>65535||a===b)throw new Error('invalid CJS production-runtime port allocation')})()",
    ],
    playwrightConsumer,
  );
  run(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "const h=await import('game-harness/production-runtime'); if(typeof h.verifyProductionRuntime!=='function'||typeof h.findAvailableProductionPort!=='function'||typeof h.ProductionRuntimeVerificationError!=='function'||typeof h.requireHardwareWebGL!=='function')throw new Error('invalid ESM production-runtime entry'); const [a,b]=await Promise.all([h.findAvailableProductionPort(),h.findAvailableProductionPort()]); if(!Number.isInteger(a)||a<1||a>65535||a===b)throw new Error('invalid ESM production-runtime port allocation')",
    ],
    playwrightConsumer,
  );
  run(
    process.execPath,
    [
      '-e',
      "const h=require('game-harness/subject-capture'); if(typeof h.captureSubject!=='function'||typeof h.SubjectCaptureError!=='function')throw new Error('invalid CJS subject-capture entry')",
    ],
    playwrightConsumer,
  );
  run(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "const h=await import('game-harness/subject-capture'); if(typeof h.captureSubject!=='function'||typeof h.SubjectCaptureError!=='function')throw new Error('invalid ESM subject-capture entry')",
    ],
    playwrightConsumer,
  );
  assertMissing(playwrightConsumer, 'vitest');
  assertMissing(playwrightConsumer, '@vitest/browser-playwright');
  run(
    process.execPath,
    [
      '-e',
      "const h=require('game-harness/playwright'); const p=h.resolvePlaywrightPort({localPort:4399,environment:{CI:'1',GITHUB_REPOSITORY:'example-org/example-game',GITHUB_RUN_ID:'1955',GITHUB_JOB:'verify'}}); if(typeof h.definePlaywrightConfig!=='function'||typeof h.resolvePlaywrightPort!=='function'||!Number.isInteger(p)||p<20000||p>=30000||typeof h.openSilentGame!=='function'||h.silentTestUrl('/game?seed=1')!=='/game?seed=1&muted=1')throw new Error('invalid CJS Playwright entry')",
    ],
    playwrightConsumer,
  );
  run(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "const h=await import('game-harness/playwright'); const p=h.resolvePlaywrightPort({localPort:4399,environment:{CI:'1',GITHUB_REPOSITORY:'example-org/example-game',GITHUB_RUN_ID:'1955',GITHUB_JOB:'verify'}}); if(typeof h.definePlaywrightConfig!=='function'||typeof h.resolvePlaywrightPort!=='function'||!Number.isInteger(p)||p<20000||p>=30000||typeof h.openSilentGame!=='function'||h.silentTestUrl('/game?seed=1')!=='/game?seed=1&muted=1')throw new Error('invalid ESM Playwright entry')",
    ],
    playwrightConsumer,
  );

  const vitestConsumer = createConsumer('vitest-browser-only-consumer');
  run(
    npmCommand,
    [
      'install',
      consumerSource,
      `vitest@${consumerVitestVersion}`,
      `@vitest/browser-playwright@${consumerVitestVersion}`,
      'playwright@1.62.1',
      '--ignore-scripts',
    ],
    vitestConsumer,
  );
  assertMissing(vitestConsumer, '@playwright/test');
  run(
    process.execPath,
    [
      '-e',
      "const h=require('game-harness/vitest'); const c=h.defineBrowserTestConfig(); const a=c.browser.provider.options.launchOptions.args; if(typeof h.defineBrowserTestConfig!=='function'||a.at(-1)!=='--mute-audio')throw new Error('invalid CJS Vitest Browser entry')",
    ],
    vitestConsumer,
  );
  run(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "const h=await import('game-harness/vitest'); const c=h.defineBrowserTestConfig(); const a=c.browser.provider.options.launchOptions.args; if(typeof h.defineBrowserTestConfig!=='function'||a.at(-1)!=='--mute-audio')throw new Error('invalid ESM Vitest Browser entry')",
    ],
    vitestConsumer,
  );

  console.log(
    'Package boundary smoke passed for peer-free root/silent QA, Playwright/production-runtime, and Vitest Browser consumers.',
  );
} finally {
  rmSync(scratchDir, { recursive: true, force: true });
}
