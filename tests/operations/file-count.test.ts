/**
 * scripts/deploy/file-count.mjs and the step of deploy.yml that opens an issue: what counts against Cloudflare's 20,000
 * files a site, and who is told, once, when they run out.
 */
import { describe, expect, it } from 'vitest';

import { countFiles, FAIL_FROM, FILE_LIMIT, passed, WARN_FROM } from '../../scripts/deploy/file-count.mjs';
import { fakeCommands, put, runShell, scratchDir } from '../support/shell';
import { ifOf, readWorkflow, runBlock, stepBody, stepNames, uncommented } from '../support/workflow';

describe('the file count', () => {
  it('is of what goes up: not what .assetsignore names, nor the rules', () => {
    const dir = scratchDir();
    for (const file of ['_headers', '_next/static/a.js', '_vinext/static-cache/index.json', 'updated.json', '.vite/manifest.json', 'left-out.json']) put(dir, file, '');
    put(dir, '.assetsignore', '# build metadata\n.vite\n/left-out.json\n');
    expect(countFiles(dir)).toBe(3);
  });

  it('warns by the thousand, before the check fails and well before Cloudflare refuses', () => {
    expect([0, 17_999, 18_000, 18_999, 19_000, 20_001].map(passed)).toEqual([null, null, 18_000, 18_000, 19_000, 20_000]);
    expect(WARN_FROM).toBeLessThan(FAIL_FROM);
    expect(FAIL_FROM).toBeLessThan(FILE_LIMIT);
  });
});

describe('deploy.yml, "Say that the files run out"', () => {
  const deploy = uncommented(readWorkflow('deploy.yml'));
  const name = 'Say that the files run out';
  const script = runBlock(stepBody(deploy, name));
  const TITLE = 'The volleyball site has over 18000 of its 20000 files';
  const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

  /** The step after a deploy that passed this thousand, or none, with the issues GitHub has: the titles it opened. */
  const opened = (thousand: string, issues: { title: string; state: string; closedAt: string | null }[] = []) => {
    const gh = `if [ "$2" = list ]; then echo '${JSON.stringify(issues)}' | jq -r "${'${@: -1}'}"; else echo "$4" >> "$CALLS"; fi`;
    const node = `echo "$1" >&2; printf 'count=18123\npassed=${thousand}\n' >> "$GITHUB_OUTPUT"`;
    const run = runShell(script, { bin: fakeCommands(scratchDir(), { gh, node }), env: { SCVAL_SPORT: 'volleyball' } });
    expect(run.status, run.stderr).toBe(0);
    expect(run.stderr.trim()).toBe('scripts/deploy/file-count.mjs');
    return run.calls;
  };

  it('comes after the upload, which it can neither stop nor fail', () => {
    const steps = stepNames(deploy);
    expect(steps.indexOf(name)).toBe(steps.indexOf('Deploy') + 1);
    expect(ifOf(deploy, name)).toBe("steps.gate.outputs.deploy == 'true'");
    expect(stepBody(deploy, name)).toContain('continue-on-error: true');
    expect(deploy).toMatch(/^permissions:\n {2}contents: read\n {2}issues: write\n\n/m);
  });

  it('opens an issue once for a thousand passed, and none for a site with room', () => {
    expect(opened('')).toEqual([]);
    expect(opened('18000')).toEqual([TITLE]);
    expect(opened('18000', [{ title: TITLE, state: 'OPEN', closedAt: null }])).toEqual([]);
    expect(opened('19000', [{ title: TITLE, state: 'OPEN', closedAt: null }])).toEqual([TITLE.replace('18000', '19000')]);
  });

  it('leaves one a person closed alone for a month', () => {
    expect(opened('18000', [{ title: TITLE, state: 'CLOSED', closedAt: daysAgo(5) }])).toEqual([]);
    expect(opened('18000', [{ title: TITLE, state: 'CLOSED', closedAt: daysAgo(200) }])).toEqual([TITLE]);
  });
});
