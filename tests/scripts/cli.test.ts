/**
 * scripts/lib/cli.ts: a CLI runs its `main` whenever it is the process's entry point, however the caller
 * spelled the path. Before runCliIfMain the team-file scripts ended with an unconditional
 * `runCli(main)`, so a symlinked checkout or `tsx scripts/<name>` without the extension still ran;
 * isEntryPoint must keep matching a script reached either way, rather than let it exit 0 having done nothing.
 */

import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { isEntryPoint } from '../../scripts/lib/cli';
import { REPO } from '../support/helpers';

const SCRIPT = path.join(REPO, 'scripts', 'refresh', 'fetch-rosters.ts');
const SCRIPT_URL = pathToFileURL(SCRIPT).href;

const tmp = mkdtempSync(path.join(tmpdir(), 'scvalfh-cli-'));
const link = path.join(tmp, 'repo');
symlinkSync(REPO, link, 'dir');
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe('isEntryPoint', () => {
  it('matches the script by its own path, without the extension and through a symlink', () => {
    expect(isEntryPoint(SCRIPT_URL, SCRIPT)).toBe(true);
    expect(isEntryPoint(SCRIPT_URL, SCRIPT.replace(/\.ts$/, ''))).toBe(true);
    expect(isEntryPoint(SCRIPT_URL, path.join(link, 'scripts', 'refresh', 'fetch-rosters.ts'))).toBe(true);
    expect(isEntryPoint(SCRIPT_URL, path.relative(process.cwd(), SCRIPT))).toBe(true);
  });

  it('does not match another script, a missing path or no argv[1]', () => {
    expect(isEntryPoint(SCRIPT_URL, path.join(REPO, 'scripts', 'refresh', 'fetch-jv.ts'))).toBe(false);
    expect(isEntryPoint(SCRIPT_URL, path.join(REPO, 'scripts', 'no-such-script.ts'))).toBe(false);
    expect(isEntryPoint(SCRIPT_URL, undefined)).toBe(false);
  });
});
