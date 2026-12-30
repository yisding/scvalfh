/**
 * scripts/deploy/file-count.mjs and warn-of-file-limit.sh: what counts against Cloudflare's 20,000 files a site, and who
 * is told, once, when they run out.
 */
import { describe, expect, it } from 'vitest';

import { countFiles, FAIL_FROM, FILE_LIMIT, passed, WARN_FROM } from '../../scripts/deploy/file-count.mjs';
import { fakeCommands, put, runScriptFile, scratchDir } from '../support/shell';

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

describe('scripts/deploy/warn-of-file-limit.sh', () => {
  const TITLE = 'The volleyball site has over 18000 of its 20000 files';
  const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

  /** After a deploy that passed this thousand, or none, with the issues GitHub has: the titles it opened. */
  const opened = (thousand: string, issues: { title: string; state: string; closedAt: string | null }[] = []) => {
    const gh = `if [ "$2" = list ]; then echo '${JSON.stringify(issues)}' | jq -r "${'${@: -1}'}"; else echo "$4" >> "$CALLS"; fi`;
    const node = `[ "$*" = scripts/deploy/file-count.mjs ] && echo "18123 ${thousand}"`;
    const run = runScriptFile('scripts/deploy/warn-of-file-limit.sh', [], { bin: fakeCommands(scratchDir(), { gh, node }), env: { SCVAL_SPORT: 'volleyball' } });
    expect(run.status, run.stderr).toBe(0);
    return run.calls;
  };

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
