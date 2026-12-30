/** The shell deploy.yml runs around a build: the upload (deploy.sh), and which preview images are kept (sort-images.sh). */
import { existsSync, readFileSync, utimesSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { REPO } from '../support/helpers';
import { commitAll, fakeCommands, git, gitInit, put, runScriptFile, scratchDir } from '../support/shell';

describe('scripts/deploy/deploy.sh', () => {
  /** Its uploads, with a `pnpm` that ends so: each one's arguments and how many batches it sends at once. */
  function upload(ending: string) {
    const dir = scratchDir();
    const repo = path.join(dir, 'repo');
    gitInit(repo);
    put(repo, 'a', '');
    commitAll(repo, 'first');
    const bin = fakeCommands(path.join(dir, 'bin'), { pnpm: `echo "$* at \${SCVAL_UPLOADS_AT_ONCE:-3}" >> "$CALLS"; ${ending}` });
    const { status, calls } = runScriptFile('scripts/deploy/deploy.sh', [], { cwd: repo, bin });
    return { status, calls, args: `exec cf deploy --prebuilt --mode cloudflare --tag ${git(repo, 'rev-parse', 'HEAD')}` };
  }

  it('tags the version with the commit it was built from, for the next plan to compare with', () => {
    const { status, calls, args } = upload('exit 0');
    expect([status, calls]).toEqual([0, [`${args} at 8`]]);
  });

  it('uploads eight batches at once, and once more at cf’s own three when that fails', () => {
    const { status, calls, args } = upload('[ -z "$SCVAL_UPLOADS_AT_ONCE" ]');
    expect([status, calls]).toEqual([0, [`${args} at 8`, `${args} at 3`]]);
    expect(upload('exit 1').status).toBe(1);
    // The patch that reads it: cf has no such setting of its own.
    expect(readFileSync(path.join(REPO, 'node_modules/cf/dist/containers-BY8pinEV.mjs'), 'utf8')).toContain('=Number(process.env.SCVAL_UPLOADS_AT_ONCE)||3,');
  });
});

describe('scripts/deploy/sort-images.sh', () => {
  const SCRIPT = 'scripts/deploy/sort-images.sh';

  /** A build that used one of two images, and drew this many more. */
  function sort(drawn: number) {
    const dir = scratchDir();
    const images = path.join(dir, 'images');
    put(images, 'gone', '');
    put(images, 'used', '');
    put(dir, 'package.json', '{}');
    put(dir, 'before', runScriptFile(SCRIPT, ['list', images]).stdout);
    // `gone` is from an earlier deploy; the build touched `used`, after the checkout wrote package.json.
    utimesSync(path.join(images, 'gone'), 1_000, 1_000);
    utimesSync(path.join(dir, 'package.json'), 2_000, 2_000);
    for (let i = 0; i < drawn; i++) put(images, `drawn-${i}`, '');
    const run = runScriptFile(SCRIPT, ['keep', images, path.join(dir, 'before')], { cwd: dir });
    expect(run.status, run.stderr).toBe(0);
    expect(existsSync(path.join(images, 'gone'))).toBe(false);
    expect(existsSync(path.join(images, 'used'))).toBe(true);
    return [run.stdout.trim(), run.outputs.keep];
  }

  it('drops the images the build did not use, and stores the rest again only when it drew many', () => {
    expect(sort(2)).toEqual(['3 images, 2 of them drawn by this build', 'false']);
    expect(sort(25)).toEqual(['26 images, 25 of them drawn by this build', 'true']);
  });

  it('starts from no folder at all, on a site’s first deploy', () => {
    const images = path.join(scratchDir(), 'images');
    expect(runScriptFile(SCRIPT, ['list', images])).toMatchObject({ status: 0, stdout: '' });
    expect(existsSync(images)).toBe(true);
  });
});
