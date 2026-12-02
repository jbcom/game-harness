import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { PNG } from 'pngjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runVisualBattery, VisualBatteryError } from '../src/visual-battery.js';

// Keep this in a separate file from the mocked visual-battery unit tests.
// The portability job runs it on actual Windows, not a stubbed process.platform.
describe.skipIf(process.platform !== 'win32')('visual battery Windows command shims', () => {
  let cwd: string;
  const harnessDir = 'harness with spaces';
  const harness = `${harnessDir}/sample.browser.test.tsx`;
  const noop = (): void => undefined;

  beforeEach(() => {
    cwd = mkdtempSync(join(tmpdir(), 'visual battery windows '));
    const baselines = join(cwd, harnessDir, '__screenshots__');
    mkdirSync(baselines, { recursive: true });
    writeFileSync(join(cwd, harness), '// fixture');
    writeFileSync(join(baselines, 'sample.png'), PNG.sync.write(new PNG({ width: 1, height: 1 })));

    // The child records what Node actually received, not the batch command line.
    writeFileSync(
      join(cwd, 'capture.cjs'),
      "require('node:fs').writeFileSync('argv.json', JSON.stringify(process.argv.slice(2)));\n",
    );
    execFileSync('git', ['init', '--quiet'], { cwd });
    execFileSync('git', ['add', '--', harnessDir], { cwd });
    execFileSync(
      'git',
      [
        '-c',
        'user.name=Test',
        '-c',
        'user.email=test@example.invalid',
        '-c',
        'commit.gpgsign=false',
        'commit',
        '--quiet',
        '-m',
        'fixture',
      ],
      { cwd },
    );
  });

  afterEach(() => {
    rmSync(cwd, { recursive: true, force: true });
  });

  function makeShim(relativePath: string): string {
    const command = join(cwd, relativePath);
    mkdirSync(dirname(command), { recursive: true });
    // Forward exactly once using %*, never unquoted individual %~N arguments.
    writeFileSync(
      command,
      `@echo off\r\n"${process.execPath}" "${join(cwd, 'capture.cjs')}" %*\r\n`,
    );
    return command;
  }

  function run(command: string, args: string[]): void {
    runVisualBattery(harnessDir, {
      cwd,
      ci: true,
      testCommand: { command, args },
      log: noop,
      error: noop,
    });
  }

  it.each(['shims with spaces/capture.cmd', 'node_modules/.bin/capture.cmd'])(
    'preserves literal argv through %s',
    (shim) => {
      const command = makeShim(shim);
      const args = [
        'ordinary',
        '',
        'two words',
        'a&b|c<d>e^f(g)',
        '%SystemRoot%',
        '!SystemRoot!',
        'embedded "quote"',
        'before' + '\\'.repeat(2) + '"after',
        'trailing' + '\\'.repeat(3),
        'following argument',
      ];

      run(command, args);

      expect(JSON.parse(readFileSync(join(cwd, 'argv.json'), 'utf8'))).toEqual([...args, harness]);
    },
  );

  it('does not execute shell syntax embedded in a fixed argument', () => {
    const command = makeShim('shims with spaces/capture.cmd');
    const args = ['literal " & echo unexpected>unexpected.txt & rem "', 'following'];

    run(command, args);

    expect(existsSync(join(cwd, 'unexpected.txt'))).toBe(false);
    expect(JSON.parse(readFileSync(join(cwd, 'argv.json'), 'utf8'))).toEqual([...args, harness]);
  });

  it.each(['\n', '\r', '\r\n'])('rejects a line break (%j) without starting the shim', (newline) => {
    const command = makeShim('shims with spaces/capture.cmd');

    expect(() => run(command, [`before${newline}after`])).toThrow(
      new VisualBatteryError(
        'one or more harnesses failed — fix the failing test before re-running visual battery',
      ),
    );
    expect(existsSync(join(cwd, 'argv.json'))).toBe(false);
  });

  it('fails closed when a real shim exits unsuccessfully', () => {
    const command = makeShim('shims with spaces/capture.cmd');
    writeFileSync(command, '@echo off\r\nexit /b 7\r\n');

    expect(() => run(command, [])).toThrow(/one or more harnesses failed/);
    expect(existsSync(join(cwd, 'argv.json'))).toBe(false);
  });
});
